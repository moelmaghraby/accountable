"""GET /api/dashboard: every dashboard figure in one response, from SQL aggregates."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import BigInteger, Connection, and_, cast, extract, func, select

from accountable import clock, rules
from accountable.db import activities, deals
from accountable.routers import Conn
from accountable.routers.activities import activity_out, activity_query, newest_first
from accountable.rules import OPEN_STAGES
from accountable.schemas import Dashboard

router = APIRouter(tags=["dashboard"])

FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")


def _next_month(day: date) -> date:
    return date(day.year + (day.month == 12), day.month % 12 + 1, 1)


def _previous_month(day: date) -> date:
    return date(day.year - (day.month == 1), (day.month - 2) % 12 + 1, 1)


def _closed_between(stage: str, start: date, end: date):
    """Deals at `stage` whose closed_at is on or after `start` and before `end`."""
    return and_(deals.c.stage == stage, deals.c.closed_at >= start, deals.c.closed_at < end)


def _total(value):
    """A sum of money as a big integer: Postgres would return a decimal."""
    return cast(func.sum(value), BigInteger)


def _sum_value(conn: Connection, condition) -> tuple[int, int]:
    row = conn.execute(
        select(func.coalesce(_total(deals.c.value_cents), 0), func.count()).where(condition)
    ).one()
    return int(row[0]), int(row[1])


def _share(part: int, whole: int) -> float | None:
    return part / whole if whole else None


def build_dashboard(conn: Connection) -> dict:
    today = clock.today()
    this_month = today.replace(day=1)
    next_month = _next_month(this_month)
    last_month = _previous_month(this_month)
    window_start, _ = rules.month_window(today)

    # Open deals by stage: value, count and value × probability.
    by_stage = {
        row.stage: row
        for row in conn.execute(
            select(
                deals.c.stage,
                _total(deals.c.value_cents).label("value"),
                func.count().label("count"),
                _total(deals.c.value_cents * deals.c.probability).label("weighted"),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }

    def stage_figure(stage: str, field: str) -> int:
        row = by_stage.get(stage)
        return int(getattr(row, field) or 0) if row else 0

    open_value = sum(stage_figure(s, "value") for s in OPEN_STAGES)
    open_count = sum(stage_figure(s, "count") for s in OPEN_STAGES)
    open_expected = rules.expected_from_sum(sum(stage_figure(s, "weighted") for s in OPEN_STAGES))

    won_this_month, won_this_month_count = _sum_value(
        conn, _closed_between("won", this_month, next_month)
    )
    won_last_month, _ = _sum_value(conn, _closed_between("won", last_month, this_month))
    won_window, won_count = _sum_value(conn, _closed_between("won", window_start, next_month))
    _, lost_count = _sum_value(conn, _closed_between("lost", window_start, next_month))

    # 12 months of revenue won and deals won, zeros where nothing was won.
    # extract() rather than SQLite's strftime, which Postgres doesn't have.
    year = extract("year", deals.c.closed_at)
    month = extract("month", deals.c.closed_at)
    monthly = {
        (int(row.year), int(row.month)): row
        for row in conn.execute(
            select(
                year.label("year"),
                month.label("month"),
                _total(deals.c.value_cents).label("revenue"),
                func.count().label("count"),
            )
            .where(_closed_between("won", window_start, next_month))
            .group_by(year, month)
        )
    }
    months = []
    for start in rules.month_starts(today):
        row = monthly.get((start.year, start.month))
        months.append(
            {
                "month": start,
                "revenue_cents": int(row.revenue) if row else 0,
                "deals_won": int(row.count) if row else 0,
            }
        )

    # Funnel (decision 3): open deals at the stage or later, plus deals won in the window.
    funnel_values = []
    for index, stage in enumerate(FUNNEL_STAGES):
        later_open = sum(stage_figure(s, "value") for s in OPEN_STAGES[index:])
        funnel_values.append((stage, later_open + won_window))
    new_value = funnel_values[0][1]
    funnel = [
        {"stage": s, "value_cents": v, "share": _share(v, new_value)} for s, v in funnel_values
    ]

    pipeline_by_stage = [
        {
            "stage": stage,
            "value_cents": stage_figure(stage, "value"),
            "count": stage_figure(stage, "count"),
            "share": _share(stage_figure(stage, "value"), open_value),
            "expected_cents": rules.expected_from_sum(stage_figure(stage, "weighted")),
        }
        for stage in OPEN_STAGES
    ]

    recent = conn.execute(activity_query().order_by(*newest_first()).limit(10)).mappings()

    overdue_condition, upcoming_condition = rules.follow_up_conditions(today)
    by_due_date = (activities.c.follow_up_date, activities.c.id)

    def follow_ups(condition) -> list[dict]:
        rows = conn.execute(activity_query().where(condition).order_by(*by_due_date)).mappings()
        return [activity_out(row) for row in rows]

    return {
        "today": today,
        "headline": {
            "open_pipeline_cents": open_value,
            "open_deal_count": open_count,
            "expected_cents": open_expected,
            "expected_share": _share(open_expected, open_value),
            "won_this_month_cents": won_this_month,
            "won_this_month_count": won_this_month_count,
            "won_last_month_cents": won_last_month,
            "win_rate": _share(won_count, won_count + lost_count),
            "won_count": won_count,
            "lost_count": lost_count,
        },
        "months": months,
        "funnel": funnel,
        "pipeline_by_stage": pipeline_by_stage,
        "recent_activity": [activity_out(row) for row in recent],
        "follow_ups": {
            "overdue": follow_ups(overdue_condition),
            "upcoming": follow_ups(upcoming_condition),
        },
    }


@router.get("/dashboard", response_model=Dashboard)
def dashboard(conn: Conn):
    return build_dashboard(conn)
