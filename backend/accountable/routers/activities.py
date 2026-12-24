"""Activity endpoints and the shared timeline query."""

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, delete, select, update

from accountable import clock
from accountable.auth import CurrentPerson
from accountable.db import SYSTEM_KINDS, activities, contacts, deals
from accountable.routers import (
    Conn,
    check_links,
    insert_row,
    join_who,
    not_found,
    who_columns,
    who_out,
)
from accountable.schemas import (
    CHOOSE_PARENT,
    Activity,
    ActivityCreate,
    ActivityUpdate,
    ValidationFailed,
)

router = APIRouter(tags=["activities"])


def activity_query():
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        *who_columns(),
    ).select_from(
        join_who(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            ),
            activities,
        )
    )


def newest_first():
    return (activities.c.occurred_at.desc(), activities.c.id.desc())


def activity_out(row) -> dict:
    activity = who_out(dict(row))
    contact_name = activity.pop("contact_name")
    deal_name = activity.pop("deal_name")
    activity["is_system"] = activity["kind"] in SYSTEM_KINDS
    activity["contact"] = (
        {"id": activity["contact_id"], "name": contact_name} if activity["contact_id"] else None
    )
    activity["deal"] = (
        {"id": activity["deal_id"], "name": deal_name} if activity["deal_id"] else None
    )
    return activity


def timeline_query(conn: Connection, condition) -> list[dict]:
    rows = conn.execute(activity_query().where(condition).order_by(*newest_first())).mappings()
    return [activity_out(row) for row in rows]


def _get(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(activity_query().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        not_found()
    return activity_out(row)


def _refuse_system(activity: dict) -> None:
    if activity["is_system"]:
        raise HTTPException(
            status_code=409, detail="Timeline entries made by Accountable can't be changed"
        )


@router.post("/activities", response_model=Activity, status_code=201)
def create_activity(payload: ActivityCreate, conn: Conn, person: CurrentPerson):
    fields = payload.model_dump()
    if (fields["contact_id"] is None) == (fields["deal_id"] is None):
        raise ValidationFailed({"contact_id": CHOOSE_PARENT})
    check_links(conn, fields)
    now = clock.now()
    fields["occurred_at"] = fields["occurred_at"] or now
    new_id = insert_row(
        conn,
        activities,
        **fields,
        created_at=now,
        updated_at=now,
        created_by=person.id,
        updated_by=person.id,
    )
    return _get(conn, new_id)


@router.patch("/activities/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, payload: ActivityUpdate, conn: Conn, person: CurrentPerson):
    _refuse_system(_get(conn, activity_id))
    fields = payload.model_dump(exclude_unset=True)
    if fields.get("follow_up_done", False) is None:
        del fields["follow_up_done"]
    if fields:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**fields, updated_at=clock.now(), updated_by=person.id)
        )
    return _get(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn):
    _refuse_system(_get(conn, activity_id))
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
