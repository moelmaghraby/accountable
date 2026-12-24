"""API routers, one per area, all mounted under /api."""

from typing import Annotated, Any, NoReturn

from fastapi import Depends, HTTPException
from sqlalchemy import Connection, FromClause, Table, func, insert, select

from accountable import db
from accountable.db import get_conn
from accountable.schemas import CHOOSE_CONTACT, CHOOSE_DEAL, CHOOSE_ORGANIZATION, ValidationFailed

# One connection and transaction per request, committed before the response is sent.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]


# Who added a record and who last changed it, joined from `people` (RULE-17).
added_by = db.people.alias("added_by")
changed_by = db.people.alias("changed_by")


def _shown_name(person) -> Any:
    """Their display name, or their email when they have none (people.md)."""
    return func.coalesce(person.c.display_name, person.c.email)


def who_columns() -> tuple:
    """The names of who added and changed each row; select them with `join_who`."""
    return (
        _shown_name(added_by).label("created_by_name"),
        _shown_name(changed_by).label("updated_by_name"),
    )


def join_who(from_clause: FromClause, table: Table) -> FromClause:
    """Join the people who added and last changed `table`'s rows, for `who_columns`."""
    return from_clause.outerjoin(added_by, added_by.c.id == table.c.created_by).outerjoin(
        changed_by, changed_by.c.id == table.c.updated_by
    )


def who_out(record: dict) -> dict:
    """Turn the ids and names from `who_columns` into {id, name}, or None for nobody."""
    for field in ("created_by", "updated_by"):
        name = record.pop(f"{field}_name")
        record[field] = {"id": record[field], "name": name} if name is not None else None
    return record


def not_found() -> NoReturn:
    raise HTTPException(status_code=404, detail="Not found")


def insert_row(conn: Connection, table: Table, **values: Any) -> int:
    """Insert one row and return its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def _exists(conn: Connection, table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


def check_links(conn: Connection, fields: dict) -> None:
    """A link to another record must point at one that exists."""
    errors = {}
    checks = [
        ("organization_id", db.organizations, CHOOSE_ORGANIZATION),
        ("main_contact_id", db.contacts, CHOOSE_CONTACT),
        ("contact_id", db.contacts, CHOOSE_CONTACT),
        ("deal_id", db.deals, CHOOSE_DEAL),
    ]
    for field, table, message in checks:
        value = fields.get(field)
        if value is not None and not _exists(conn, table, value):
            errors[field] = message
    if errors:
        raise ValidationFailed(errors)
