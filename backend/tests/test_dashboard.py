"""GET /api/dashboard against a small known data set (DASH-1 to DASH-7)."""

from datetime import date
from typing import cast

import pytest
from conftest import MARIA, SAM, TODAY  # Wednesday 2 December 2026
from sqlalchemy import Connection
from sqlalchemy.dialects import postgresql

from accountable.routers.dashboard import build_dashboard


@pytest.fixture
def data(make):
    contact = make.contact(name="Kim", status="qualified")
    deals = {
        # Open: $105,000 in all, expected $54,750.
        "a": make.deal(stage="new", value_cents=10_000_00),
        "b": make.deal(stage="qualified", value_cents=20_000_00),
        "c": make.deal(stage="proposal", value_cents=30_000_00),
        "d": make.deal(stage="negotiation", value_cents=40_000_00, main_contact_id=contact["id"]),
        "e": make.deal(stage="negotiation", value_cents=5_000_00),
        # Won: one this month, two last month, one in January, one 13 months ago.
        "w1": make.deal(stage="won", value_cents=8_000_00, close_date="2026-12-01"),
        "w2": make.deal(stage="won", value_cents=12_000_00, close_date="2026-11-15"),
        "w3": make.deal(stage="won", value_cents=3_000_00, close_date="2026-11-03"),
        "w4": make.deal(stage="won", value_cents=6_000_00, close_date="2026-01-10"),
        "w5": make.deal(stage="won", value_cents=50_000_00, close_date="2025-11-20"),
        # Lost: one in the window, one just before it.
        "l1": make.deal(stage="lost", value_cents=7_000_00, close_date="2026-10-05"),
        "l2": make.deal(stage="lost", value_cents=1_000_00, close_date="2025-12-30"),
    }
    return {"contact": contact, "deals": deals}


def dashboard(client):
    return client.get("/api/dashboard").json()


def test_today(client, data):
    assert dashboard(client)["today"] == TODAY.isoformat()


def test_headline_figures(client, data):
    headline = dashboard(client)["headline"]
    assert headline["open_pipeline_cents"] == 105_000_00
    assert headline["open_deal_count"] == 5
    assert headline["expected_cents"] == 54_750_00
    assert headline["expected_share"] == pytest.approx(54_750 / 105_000)
    assert headline["won_this_month_cents"] == 8_000_00
    assert headline["won_this_month_count"] == 1
    assert headline["won_last_month_cents"] == 15_000_00
    assert (headline["won_count"], headline["lost_count"]) == (4, 1)
    assert headline["win_rate"] == pytest.approx(0.8)


def test_win_rate_is_null_when_nothing_closed(client, make):
    make.deal(stage="new")
    assert dashboard(client)["headline"]["win_rate"] is None


def test_twelve_months(client, data):
    months = dashboard(client)["months"]
    assert [m["month"] for m in months] == [date(2026, m, 1).isoformat() for m in range(1, 13)]
    figures = {m["month"][:7]: (m["revenue_cents"], m["deals_won"]) for m in months}
    assert figures["2026-01"] == (6_000_00, 1)
    assert figures["2026-11"] == (15_000_00, 2)
    assert figures["2026-12"] == (8_000_00, 1)
    assert figures["2026-06"] == (0, 0)
    # The deal won 13 months ago is left out.
    assert sum(m["revenue_cents"] for m in months) == 29_000_00


def test_funnel(client, data):
    funnel = dashboard(client)["funnel"]
    assert [row["stage"] for row in funnel] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
    ]
    values = [row["value_cents"] for row in funnel]
    # Open deals at the stage or later plus deals won in the window ($29,000); lost left out.
    assert values == [134_000_00, 124_000_00, 104_000_00, 74_000_00, 29_000_00]
    assert [row["share"] for row in funnel] == pytest.approx(
        [1, 124 / 134, 104 / 134, 74 / 134, 29 / 134]
    )


def test_pipeline_by_stage(client, data):
    blocks = dashboard(client)["pipeline_by_stage"]
    assert [(b["stage"], b["value_cents"], b["count"], b["expected_cents"]) for b in blocks] == [
        ("new", 10_000_00, 1, 1_000_00),
        ("qualified", 20_000_00, 1, 5_000_00),
        ("proposal", 30_000_00, 1, 15_000_00),
        ("negotiation", 45_000_00, 2, 33_750_00),
    ]
    assert [b["share"] for b in blocks] == pytest.approx([10 / 105, 20 / 105, 30 / 105, 45 / 105])


def test_recent_activity_is_ten_newest_including_system_entries(client, make, data):
    deal = data["deals"]["a"]
    made = [
        make.activity(deal_id=deal["id"], occurred_at=f"2026-11-{day:02d}T10:00")["id"]
        for day in range(1, 13)
    ]
    make.patch("contacts", data["contact"]["id"], status="customer")  # system entry, now
    recent = dashboard(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["kind"] == "status_change"
    assert recent[0]["contact"] == {"id": data["contact"]["id"], "name": "Kim"}
    assert [a["id"] for a in recent[1:]] == list(reversed(made))[:9]
    assert recent[1]["deal"]["id"] == deal["id"]


def test_follow_ups(client, make, data):
    contact = data["contact"]

    def follow_up(day, done=False):
        return make.activity(contact_id=contact["id"], follow_up_date=day, follow_up_done=done)[
            "id"
        ]

    overdue_late_nov = follow_up("2026-11-30")
    overdue_mid_nov = follow_up("2026-11-25")
    follow_up("2026-11-20", done=True)
    upcoming_week = follow_up("2026-12-09")
    upcoming_today = follow_up("2026-12-02")
    follow_up("2026-12-10")
    follow_up("2026-12-04", done=True)
    groups = dashboard(client)["follow_ups"]
    assert [a["id"] for a in groups["overdue"]] == [overdue_mid_nov, overdue_late_nov]
    assert [a["id"] for a in groups["upcoming"]] == [upcoming_today, upcoming_week]


def test_winning_a_deal_shows_straight_away(client, make, data):
    before = dashboard(client)["headline"]["won_this_month_cents"]
    make.move(data["deals"]["d"]["id"], "won", 0)
    after = dashboard(client)["headline"]
    assert after["won_this_month_cents"] == before + 40_000_00
    assert after["open_pipeline_cents"] == 65_000_00


def test_recent_activity_carries_who_added_each_entry(client, make, as_person, data):
    note = make.activity(contact_id=data["contact"]["id"])
    as_person(MARIA)
    make.patch("contacts", data["contact"]["id"], status="customer")
    recent = dashboard(client)["recent_activity"]
    assert recent[0]["kind"] == "status_change"
    assert recent[0]["created_by"] == {"id": MARIA.id, "name": "Maria Lopez"}
    assert recent[1]["id"] == note["id"]
    assert recent[1]["created_by"] == {"id": SAM.id, "name": "Sam Lee"}


class PostgresCompiling:
    """A connection that compiles each statement for Postgres before running it on SQLite."""

    def __init__(self, conn: Connection):
        self.conn = conn
        self.statements: list[str] = []

    def execute(self, statement, *args, **kwargs):
        self.statements.append(str(statement.compile(dialect=postgresql.dialect())))
        return self.conn.execute(statement, *args, **kwargs)


def test_queries_compile_for_postgres_with_integer_sums(conn, data):
    """Risk 2: no SQLite-only function, and every sum comes back as a big integer."""
    compiling = PostgresCompiling(conn)
    build_dashboard(cast(Connection, compiling))
    sql = "\n".join(compiling.statements)
    assert "strftime" not in sql
    assert "EXTRACT(year FROM deals.closed_at)" in sql
    assert sql.count("sum(") > 0
    assert sql.count("sum(") == sql.count("CAST(sum(")
    assert "AS BIGINT)" in sql


def test_a_ten_million_dollar_deal_at_full_probability(client, make):
    """value_cents × probability passes 2³¹ here, which a 32-bit integer can't hold."""
    make.deal(stage="negotiation", value_cents=10_000_000_00, probability=100)
    headline = dashboard(client)["headline"]
    assert headline["open_pipeline_cents"] == 10_000_000_00
    assert headline["expected_cents"] == 10_000_000_00
