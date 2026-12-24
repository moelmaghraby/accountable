"""Deal endpoints, the pipeline board and moves."""

from datetime import date

from fastapi import APIRouter, Response
from sqlalchemy import Connection, and_, case, delete, func, or_, select, update

from accountable import clock, rules
from accountable.auth import CurrentPerson
from accountable.db import activities, contacts, deals, organizations
from accountable.routers import (
    Conn,
    check_links,
    insert_row,
    join_who,
    not_found,
    who_columns,
    who_out,
)
from accountable.routers.activities import timeline_query
from accountable.rules import CLOSED_STAGES, OPEN_STAGES, STAGES
from accountable.schemas import (
    ENTER_CLOSE_DATE,
    Activity,
    Deal,
    DealCreate,
    DealImpact,
    DealUpdate,
    MoveRequest,
    MoveResult,
    Pipeline,
    ValidationFailed,
)

router = APIRouter(tags=["deals"])

main_contacts = contacts.alias("main_contacts")


def deal_query():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        main_contacts.c.name.label("main_contact_name"),
        *who_columns(),
    ).select_from(
        join_who(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                main_contacts, deals.c.main_contact_id == main_contacts.c.id
            ),
            deals,
        )
    )


def deal_out(row, today: date) -> dict:
    deal = who_out(dict(row))
    deal["is_late"] = rules.is_late(deal["stage"], deal["close_date"], today)
    deal["expected_cents"] = rules.expected_from_sum(deal["value_cents"] * deal["probability"])
    return deal


def deal_summaries(conn: Connection, condition) -> list[dict]:
    """Deals for a record page: open ones by close date, then closed ones, newest first."""
    today = clock.today()
    is_open = deals.c.stage.in_(OPEN_STAGES)
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value_cents,
            deals.c.probability,
            deals.c.close_date,
        )
        .where(condition)
        .order_by(
            case((is_open, 0), else_=1),
            # Open deals by close date, soonest first, undated last.
            case((is_open, deals.c.close_date)).asc().nulls_last(),
            # Closed deals newest first.
            case((is_open, None), else_=deals.c.close_date).desc(),
            deals.c.id,
        )
    ).mappings()
    return [
        {**row, "is_late": rules.is_late(row["stage"], row["close_date"], today)} for row in rows
    ]


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(deal_query().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        not_found()
    return deal_out(row, clock.today())


@router.get("/deals", response_model=list[Deal])
def list_deals(conn: Conn):
    today = clock.today()
    return [
        deal_out(row, today) for row in conn.execute(deal_query().order_by(deals.c.id)).mappings()
    ]


@router.post("/deals", response_model=Deal, status_code=201)
def create_deal(payload: DealCreate, conn: Conn, person: CurrentPerson):
    fields = payload.model_dump()
    check_links(conn, fields)
    stage = fields["stage"]
    if fields["probability"] is None:
        fields["probability"] = rules.usual_probability(stage)  # RULE-1
    if stage in CLOSED_STAGES:
        # A deal created closed is dated today unless a close date is given.
        fields["close_date"] = fields["close_date"] or clock.today()
        fields["closed_at"] = fields["close_date"]
    now = clock.now()
    new_id = insert_row(
        conn,
        deals,
        **fields,
        board_position=0,
        created_at=now,
        updated_at=now,
        created_by=person.id,
        updated_by=person.id,
    )
    rules.insert_at_top(conn, new_id, stage)  # RULE-14
    if stage == "won":
        rules.make_customer_if_won(conn, new_id, person.id)  # RULE-6
    return get_deal(conn, new_id)


@router.get("/deals/{deal_id}", response_model=Deal)
def read_deal(deal_id: int, conn: Conn):
    return get_deal(conn, deal_id)


@router.patch("/deals/{deal_id}", response_model=Deal)
def update_deal(deal_id: int, payload: DealUpdate, conn: Conn, person: CurrentPerson):
    current = get_deal(conn, deal_id)
    fields = payload.model_dump(exclude_unset=True)
    check_links(conn, fields)
    new_stage = fields.pop("stage", None) or current["stage"]
    stage_changed = new_stage != current["stage"]

    if new_stage in CLOSED_STAGES and "close_date" in fields and fields["close_date"] is None:
        raise ValidationFailed({"close_date": ENTER_CLOSE_DATE})

    if fields:
        values = dict(fields)
        # Editing the close date of a closed deal moves closed_at with it (RULE-3).
        if not stage_changed and new_stage in CLOSED_STAGES and "close_date" in fields:
            values["closed_at"] = fields["close_date"]
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**values, updated_at=clock.now(), updated_by=person.id)
        )

    if stage_changed:
        rules.change_stage(conn, deal_id, new_stage, person.id, given=fields)  # RULE-2 to RULE-6
        rules.insert_at_top(conn, deal_id, new_stage)
    return get_deal(conn, deal_id)


def _impact(conn: Connection, deal_id: int) -> dict:
    return {
        "activities": conn.execute(
            select(func.count()).where(activities.c.deal_id == deal_id)
        ).scalar_one()
    }


@router.get("/deals/{deal_id}/delete-impact", response_model=DealImpact)
def deal_delete_impact(deal_id: int, conn: Conn):
    get_deal(conn, deal_id)
    return _impact(conn, deal_id)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn):
    """RULE-12: its activities go with it (ON DELETE CASCADE)."""
    get_deal(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    return Response(status_code=204)


@router.get("/deals/{deal_id}/timeline", response_model=list[Activity])
def deal_timeline(deal_id: int, conn: Conn):
    get_deal(conn, deal_id)
    return timeline_query(conn, activities.c.deal_id == deal_id)


# --- The board ------------------------------------------------------------------


def build_pipeline(conn: Connection) -> dict:
    """Open deals and those closed in the last 90 days, by stage in board order, with totals."""
    today = clock.today()
    visible = or_(
        deals.c.stage.in_(OPEN_STAGES),
        and_(deals.c.stage.in_(CLOSED_STAGES), deals.c.closed_at >= rules.board_cutoff(today)),
    )
    columns = {stage: [] for stage in STAGES}
    for row in conn.execute(deal_query().where(visible).order_by(*rules.board_order())).mappings():
        columns[row["stage"]].append(deal_out(row, today))

    def totals(cards: list[dict]) -> dict:
        return {
            "count": len(cards),
            "value_cents": sum(card["value_cents"] for card in cards),
            "expected_cents": rules.expected_cents(
                (c["value_cents"], c["probability"]) for c in cards
            ),
        }

    open_cards = [card for stage in OPEN_STAGES for card in columns[stage]]
    return {
        "today": today,
        "totals": totals(open_cards),
        "columns": [
            {"stage": stage, **totals(cards), "cards": cards} for stage, cards in columns.items()
        ],
    }


@router.get("/pipeline", response_model=Pipeline)
def pipeline(conn: Conn):
    return build_pipeline(conn)


@router.post("/deals/{deal_id}/move", response_model=MoveResult)
def move_deal(deal_id: int, payload: MoveRequest, conn: Conn, person: CurrentPerson):
    get_deal(conn, deal_id)
    # RULE-14, and RULE-2 to RULE-6 when the stage changes
    rules.move_deal(conn, deal_id, payload.stage, payload.position, person.id)
    board = build_pipeline(conn)
    return {
        "deal": get_deal(conn, deal_id),
        "totals": board["totals"],
        "columns": [
            {key: column[key] for key in ("stage", "count", "value_cents", "expected_cents")}
            for column in board["columns"]
        ],
    }
