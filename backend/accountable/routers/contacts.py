"""Contact endpoints, including the contact timeline (RULE-8)."""

from fastapi import APIRouter, Response
from sqlalchemy import Connection, delete, func, or_, select, update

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
from accountable.routers.deals import deal_summaries
from accountable.schemas import (
    Activity,
    Contact,
    ContactCreate,
    ContactDetail,
    ContactImpact,
    ContactUpdate,
)

router = APIRouter(tags=["contacts"])


def _query():
    return select(
        contacts, organizations.c.name.label("organization_name"), *who_columns()
    ).select_from(
        join_who(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id),
            contacts,
        )
    )


def _get_row(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(_query().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        not_found()
    return who_out(dict(row))


@router.get("/contacts", response_model=list[Contact])
def list_contacts(conn: Conn):
    return [who_out(dict(row)) for row in conn.execute(_query().order_by(contacts.c.id)).mappings()]


@router.post("/contacts", response_model=Contact, status_code=201)
def create_contact(payload: ContactCreate, conn: Conn, person: CurrentPerson):
    fields = payload.model_dump()
    check_links(conn, fields)
    now = clock.now()
    new_id = insert_row(
        conn,
        contacts,
        **fields,
        created_at=now,
        updated_at=now,
        created_by=person.id,
        updated_by=person.id,
    )
    return _get_row(conn, new_id)


@router.get("/contacts/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Conn):
    row = _get_row(conn, contact_id)
    row["organization"] = (
        {"id": row["organization_id"], "name": row["organization_name"]}
        if row["organization_id"]
        else None
    )
    row["deals"] = deal_summaries(conn, deals.c.main_contact_id == contact_id)
    return row


@router.patch("/contacts/{contact_id}", response_model=Contact)
def update_contact(contact_id: int, payload: ContactUpdate, conn: Conn, person: CurrentPerson):
    _get_row(conn, contact_id)
    fields = payload.model_dump(exclude_unset=True)
    check_links(conn, fields)
    new_status = fields.pop("status", None)
    if fields:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**fields, updated_at=clock.now(), updated_by=person.id)
        )
    if new_status is not None:
        # decision 5: every status change is logged
        rules.change_status(conn, contact_id, new_status, person.id)
    return _get_row(conn, contact_id)


def _impact(conn: Connection, contact_id: int) -> dict:
    own_activities = select(func.count()).where(activities.c.contact_id == contact_id)
    main_contact_deals = select(func.count()).where(deals.c.main_contact_id == contact_id)
    return {
        "activities": conn.execute(own_activities).scalar_one(),
        "deals": conn.execute(main_contact_deals).scalar_one(),
    }


@router.get("/contacts/{contact_id}/delete-impact", response_model=ContactImpact)
def contact_delete_impact(contact_id: int, conn: Conn):
    _get_row(conn, contact_id)
    return _impact(conn, contact_id)


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn):
    """RULE-11: their own activities go; their deals stay, with no main contact."""
    _get_row(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


@router.get("/contacts/{contact_id}/timeline", response_model=list[Activity])
def contact_timeline(contact_id: int, conn: Conn):
    """RULE-8: their own activities, plus those on deals where they're the main contact now."""
    _get_row(conn, contact_id)
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return timeline_query(
        conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
    )
