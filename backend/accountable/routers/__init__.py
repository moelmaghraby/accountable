"""API routers, one per area, all mounted under /api."""

from typing import Annotated, Any, NoReturn

from fastapi import Depends, HTTPException
from sqlalchemy import Connection, Table, insert, select

from accountable import db
from accountable.db import get_conn
from accountable.schemas import CHOOSE_CONTACT, CHOOSE_DEAL, CHOOSE_ORGANIZATION, ValidationFailed

# One connection and transaction per request, committed before the response is sent.
Conn = Annotated[Connection, Depends(get_conn, scope="function")]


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
