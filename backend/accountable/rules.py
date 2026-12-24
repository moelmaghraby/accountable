"""Business rules from spec section 3.

The pure functions at the top have no database access. The functions below them
take a connection and run inside the request's one transaction, and the id of the
person making the change, so what they write is recorded against them (RULE-17).
"""

from collections.abc import Iterable
from datetime import date, timedelta

from sqlalchemy import Connection, and_, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
STATUS_LABELS = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}

BOARD_WINDOW_DAYS = 90
FOLLOW_UP_WINDOW_DAYS = 7


# --- Pure rules ---------------------------------------------------------------


def usual_probability(stage: str) -> int:
    """RULE-1."""
    return USUAL_PROBABILITY[stage]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """RULE-7: open, with a close date before today."""
    return is_open(stage) and close_date is not None and close_date < today


def follow_up_bucket(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """RULE-13: "overdue", "upcoming" (today to today + 7, both included) or None."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=FOLLOW_UP_WINDOW_DAYS):
        return "upcoming"
    return None


def expected_from_sum(sum_value_times_probability: int) -> int:
    """Expected revenue in cents from the sum of value_cents × probability, rounded once."""
    return (int(sum_value_times_probability) + 50) // 100


def expected_cents(deals_: Iterable[tuple[int, int]]) -> int:
    """RULE-9: the sum of value × probability, for (value_cents, probability) pairs."""
    return expected_from_sum(sum(value * probability for value, probability in deals_))


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + (day.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def month_starts(today: date) -> list[date]:
    """The first day of each of the 12 months up to and including this one."""
    this_month = today.replace(day=1)
    return [_add_months(this_month, offset) for offset in range(-11, 1)]


def month_window(today: date) -> tuple[date, date]:
    """The dashboard's 12 months: the first day of the month 11 months ago, to today."""
    return month_starts(today)[0], today


def board_cutoff(today: date) -> date:
    """Won and Lost show deals whose closed_at is on or after this date (PIPE-1)."""
    return today - timedelta(days=BOARD_WINDOW_DAYS)


# --- Rules that write -----------------------------------------------------------


def _write_activity(
    conn: Connection, kind: str, description: str, person_id: str, *, contact_id=None, deal_id=None
) -> None:
    now = clock.now()
    conn.execute(
        insert(activities).values(
            kind=kind,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            occurred_at=now,
            follow_up_date=None,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
            created_by=person_id,
            updated_by=person_id,
        )
    )


def change_status(conn: Connection, contact_id: int, new_status: str, person_id: str) -> bool:
    """RULE-6 and decision 5: change a contact's status and write the timeline entry.

    Returns True if the status changed.
    """
    old_status = conn.execute(
        select(contacts.c.status).where(contacts.c.id == contact_id)
    ).scalar_one()
    if old_status == new_status:
        return False
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status=new_status, updated_at=clock.now(), updated_by=person_id)
    )
    _write_activity(
        conn,
        "status_change",
        f"Status changed from {STATUS_LABELS[old_status]} to {STATUS_LABELS[new_status]}",
        person_id,
        contact_id=contact_id,
    )
    return True


def make_customer_if_won(conn: Connection, deal_id: int, person_id: str) -> None:
    """RULE-6: a won deal makes its main contact a customer."""
    contact_id = conn.execute(
        select(deals.c.main_contact_id).where(deals.c.id == deal_id)
    ).scalar_one()
    if contact_id is not None:
        change_status(conn, contact_id, "customer", person_id)


def change_stage(
    conn: Connection, deal_id: int, new_stage: str, person_id: str, given: dict | None = None
) -> None:
    """RULE-2 to RULE-6 for a deal whose stage changes.

    `given` holds the other fields saved in the same request. A probability or
    close date given there wins over the one the stage would set.
    """
    given = given or {}
    old_stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()
    if old_stage == new_stage:
        return

    values: dict = {"stage": new_stage, "updated_at": clock.now(), "updated_by": person_id}
    # RULE-2: the new stage's usual probability, unless one was given in the same save.
    if given.get("probability") is None:
        values["probability"] = usual_probability(new_stage)
    if new_stage in CLOSED_STAGES:
        # RULE-3: closing sets the close date to today, unless one was given.
        close_date = given.get("close_date") or clock.today()
        values["close_date"] = close_date
        values["closed_at"] = close_date
    else:
        # RULE-4: reopening clears closed_at and keeps close_date.
        values["closed_at"] = None
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    # RULE-5
    _write_activity(
        conn,
        "stage_change",
        f"Moved from {STAGE_LABELS[old_stage]} to {STAGE_LABELS[new_stage]}",
        person_id,
        deal_id=deal_id,
    )
    # RULE-6
    if new_stage == "won":
        make_customer_if_won(conn, deal_id, person_id)


def _visible_condition(stage: str, today: date):
    """Which deals of a stage the board shows: every open deal, or closed in the last 90 days."""
    condition = deals.c.stage == stage
    if stage in CLOSED_STAGES:
        condition = and_(condition, deals.c.closed_at >= board_cutoff(today))
    return condition


def board_order():
    return (deals.c.board_position, deals.c.id)


def _column_ids(
    conn: Connection, stage: str, today: date, exclude: int | None = None
) -> tuple[list[int], list[int]]:
    """The ids in a column in board order, split into (visible, hidden)."""
    query = (
        select(deals.c.id, deals.c.closed_at).where(deals.c.stage == stage).order_by(*board_order())
    )
    if exclude is not None:
        query = query.where(deals.c.id != exclude)
    cutoff = board_cutoff(today)
    visible, hidden = [], []
    for row in conn.execute(query):
        if stage in CLOSED_STAGES and (row.closed_at is None or row.closed_at < cutoff):
            hidden.append(row.id)
        else:
            visible.append(row.id)
    return visible, hidden


def _write_positions(conn: Connection, ids: list[int]) -> None:
    # Only the position: other cards closing up or making room isn't a change to them (RULE-17).
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(board_position=position))


def move_deal(conn: Connection, deal_id: int, stage: str, position: int, person_id: str) -> None:
    """RULE-14: put a deal at `position` among the visible cards of `stage`'s column."""
    today = clock.today()
    old_stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()

    # The stage rules first, so a Won or Lost card is dated today and counts as visible.
    if old_stage != stage:
        change_stage(conn, deal_id, stage, person_id)
    else:
        # A move within the column is still a change to the deal (RULE-17).
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(updated_at=clock.now(), updated_by=person_id)
        )

    visible, hidden = _column_ids(conn, stage, today, exclude=deal_id)
    position = max(0, min(position, len(visible)))
    _write_positions(conn, visible[:position] + [deal_id] + visible[position:] + hidden)

    if old_stage != stage:
        old_visible, old_hidden = _column_ids(conn, old_stage, today)
        _write_positions(conn, old_visible + old_hidden)


def insert_at_top(conn: Connection, deal_id: int, stage: str) -> None:
    """A new deal, or one whose stage changed in a form, goes to the top of its column."""
    conn.execute(
        update(deals)
        .where(and_(deals.c.stage == stage, deals.c.id != deal_id))
        .values(board_position=deals.c.board_position + 1)
    )
    conn.execute(update(deals).where(deals.c.id == deal_id).values(board_position=0))


def follow_up_conditions(today: date):
    """SQL conditions for overdue and upcoming follow-ups (RULE-13)."""
    pending = and_(activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False))
    overdue = and_(pending, activities.c.follow_up_date < today)
    upcoming = and_(
        pending,
        activities.c.follow_up_date >= today,
        activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_WINDOW_DAYS),
    )
    return overdue, upcoming
