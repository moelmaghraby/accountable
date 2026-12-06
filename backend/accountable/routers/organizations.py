"""Organization endpoints."""

from fastapi import APIRouter, Response
from sqlalchemy import case, delete, func, select, update

from accountable import clock
from accountable.db import contacts, deals, organizations
from accountable.routers import Conn, insert_row, not_found
from accountable.routers.deals import deal_summaries
from accountable.rules import OPEN_STAGES
from accountable.schemas import (
    Organization,
    OrganizationCreate,
    OrganizationDetail,
    OrganizationImpact,
    OrganizationListItem,
    OrganizationUpdate,
)

router = APIRouter(tags=["organizations"])


def _list_query():
    contact_counts = (
        select(contacts.c.organization_id.label("org_id"), func.count().label("contact_count"))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open = deals.c.stage.in_(OPEN_STAGES)
    deal_figures = (
        select(
            deals.c.organization_id.label("org_id"),
            func.sum(case((is_open, 1), else_=0)).label("open_deal_count"),
            func.sum(case((is_open, deals.c.value_cents), else_=0)).label("open_value_cents"),
            func.sum(case((deals.c.stage == "won", deals.c.value_cents), else_=0)).label(
                "won_value_cents"
            ),
        )
        .where(deals.c.organization_id.is_not(None))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    return select(
        organizations,
        func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
        func.coalesce(deal_figures.c.open_deal_count, 0).label("open_deal_count"),
        func.coalesce(deal_figures.c.open_value_cents, 0).label("open_value_cents"),
        func.coalesce(deal_figures.c.won_value_cents, 0).label("won_value_cents"),
    ).select_from(
        organizations.outerjoin(
            contact_counts, contact_counts.c.org_id == organizations.c.id
        ).outerjoin(deal_figures, deal_figures.c.org_id == organizations.c.id)
    )


def _get_row(conn, organization_id: int):
    row = (
        conn.execute(_list_query().where(organizations.c.id == organization_id)).mappings().first()
    )
    if row is None:
        not_found()
    return row


@router.get("/organizations", response_model=list[OrganizationListItem])
def list_organizations(conn: Conn):
    return conn.execute(_list_query().order_by(organizations.c.id)).mappings().all()


@router.post("/organizations", response_model=Organization, status_code=201)
def create_organization(payload: OrganizationCreate, conn: Conn):
    now = clock.now()
    new_id = insert_row(conn, organizations, **payload.model_dump(), created_at=now, updated_at=now)
    return _get_row(conn, new_id)


@router.get("/organizations/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: int, conn: Conn):
    row = dict(_get_row(conn, organization_id))
    row["contacts"] = (
        conn.execute(
            select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status)
            .where(contacts.c.organization_id == organization_id)
            .order_by(func.lower(contacts.c.name), contacts.c.id)
        )
        .mappings()
        .all()
    )
    row["deals"] = deal_summaries(conn, deals.c.organization_id == organization_id)
    return row


@router.patch("/organizations/{organization_id}", response_model=Organization)
def update_organization(organization_id: int, payload: OrganizationUpdate, conn: Conn):
    _get_row(conn, organization_id)
    fields = payload.model_dump(exclude_unset=True)
    if fields:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**fields, updated_at=clock.now())
        )
    return _get_row(conn, organization_id)


def _impact(conn, organization_id: int) -> dict:
    count_contacts = select(func.count()).where(contacts.c.organization_id == organization_id)
    count_deals = select(func.count()).where(deals.c.organization_id == organization_id)
    return {
        "contacts": conn.execute(count_contacts).scalar_one(),
        "deals": conn.execute(count_deals).scalar_one(),
    }


@router.get("/organizations/{organization_id}/delete-impact", response_model=OrganizationImpact)
def organization_delete_impact(organization_id: int, conn: Conn):
    _get_row(conn, organization_id)
    return _impact(conn, organization_id)


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Conn):
    """RULE-10: contacts and deals are kept, with no organization (ON DELETE SET NULL)."""
    _get_row(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return Response(status_code=204)
