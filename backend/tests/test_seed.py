"""The sample data and the seed command (SEED-1 to SEED-5)."""

from collections import Counter
from datetime import date, datetime, timedelta

import pytest
from conftest import TODAY
from sqlalchemy import func, insert, select

from accountable import db, rules, seed
from accountable.db import activities, contacts, deals, organizations, people
from accountable.routers.dashboard import build_dashboard


@pytest.fixture
def seeded(client, conn):
    seed.reset(conn)
    return conn


def rows(conn, table):
    return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def test_standard_counts(seeded):
    orgs = rows(seeded, organizations)
    all_contacts = rows(seeded, contacts)
    all_deals = rows(seeded, deals)
    assert len(orgs) == 12
    assert len({o["industry"] for o in orgs}) >= 6
    assert len(all_contacts) == 40
    assert Counter(c["status"] for c in all_contacts) == {
        "lead": 16,
        "qualified": 12,
        "customer": 12,
    }
    assert len(all_deals) == 40
    assert Counter(d["stage"] for d in all_deals) == {
        "new": 6,
        "qualified": 6,
        "proposal": 5,
        "negotiation": 5,
        "won": 13,
        "lost": 5,
    }
    assert 110 <= seeded.execute(select(func.count()).select_from(activities)).scalar_one() <= 130


def test_names_are_distinct(seeded):
    assert len({d["name"] for d in rows(seeded, deals)}) == 40
    assert len({c["name"] for c in rows(seeded, contacts)}) == 40


def test_every_month_has_a_won_deal(seeded):
    months = build_dashboard(seeded)["months"]
    assert all(m["deals_won"] >= 1 for m in months)


def test_three_or_four_late_deals_in_two_stages(seeded):
    late = [d for d in rows(seeded, deals) if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert 3 <= len(late) <= 4
    assert len({d["stage"] for d in late}) >= 2


def test_open_close_dates_over_next_four_months(seeded):
    dates = [
        d["close_date"]
        for d in rows(seeded, deals)
        if d["stage"] in rules.OPEN_STAGES and d["close_date"]
    ]
    assert max(dates) <= TODAY + timedelta(days=125)
    assert any(d > TODAY + timedelta(days=60) for d in dates)


def test_follow_ups(seeded):
    acts = rows(seeded, activities)
    buckets = Counter(
        rules.follow_up_bucket(a["follow_up_date"], a["follow_up_done"], TODAY) for a in acts
    )
    assert 4 <= buckets["upcoming"] <= 6
    assert buckets["overdue"] == 3
    assert sum(1 for a in acts if a["follow_up_done"]) == 5


def test_closed_deals_in_last_90_days(seeded):
    cutoff = rules.board_cutoff(TODAY)
    recent = Counter(
        d["stage"] for d in rows(seeded, deals) if d["closed_at"] and d["closed_at"] >= cutoff
    )
    assert recent["won"] >= 3
    assert recent["lost"] >= 2


def test_won_deals_main_contacts_are_customers(seeded):
    status = {c["id"]: c["status"] for c in rows(seeded, contacts)}
    for deal in rows(seeded, deals):
        if deal["stage"] == "won":
            assert status[deal["main_contact_id"]] == "customer"


def test_history_entries(seeded):
    acts = rows(seeded, activities)
    stage_entries = [a for a in acts if a["kind"] == "stage_change"]
    past_new = [d for d in rows(seeded, deals) if d["stage"] != "new"]
    assert len(stage_entries) == len(past_new)
    assert all(a["occurred_at"].date() <= TODAY for a in acts)
    user = [a for a in acts if a["kind"] in ("call", "email", "note")]
    assert {a["contact_id"] for a in user if a["contact_id"]} == {
        c["id"] for c in rows(seeded, contacts)
    }


def test_board_positions_follow_column_order(seeded):
    for stage in rules.STAGES:
        positions = sorted(d["board_position"] for d in rows(seeded, deals) if d["stage"] == stage)
        assert positions == list(range(len(positions)))


def snapshot(conn):
    return {
        "orgs": rows(conn, organizations),
        "contacts": rows(conn, contacts),
        "deals": rows(conn, deals),
        "activities": rows(conn, activities),
    }


def test_same_data_for_the_same_day(seeded):
    first = snapshot(seeded)
    seed.reset(seeded)
    assert snapshot(seeded) == first


def test_a_month_later_is_the_same_data_shifted(seeded, fixed_clock):
    before = snapshot(seeded)
    later = date(2027, 1, 2)
    fixed_clock.set(later)
    seed.reset(seeded)
    after = snapshot(seeded)
    shift = later - TODAY

    def plain(deal):
        return {
            k: deal[k] for k in ("name", "stage", "value_cents", "probability", "main_contact_id")
        }

    assert [plain(d) for d in after["deals"]] == [plain(d) for d in before["deals"]]
    for old, new in zip(before["deals"], after["deals"], strict=True):
        if old["stage"] == "won":
            # Won deals keep their place in the months: the same day, a month later.
            assert (new["close_date"].day, new["close_date"].month) == (
                old["close_date"].day,
                old["close_date"].month % 12 + 1,
            )
        elif old["close_date"] is not None:
            assert new["close_date"] - old["close_date"] == shift
    assert [c["name"] for c in after["contacts"]] == [c["name"] for c in before["contacts"]]
    assert len(after["activities"]) == len(before["activities"])


def test_command_without_yes_does_nothing_unless_yes(client, monkeypatch, capsys):
    org = client.post("/api/organizations", json={"name": "Keep me"}).json()
    monkeypatch.setattr("builtins.input", lambda prompt: "no")
    assert seed.main([]) == 0
    assert client.get(f"/api/organizations/{org['id']}").status_code == 200
    assert "Nothing was changed." in capsys.readouterr().out


def test_command_question_names_the_test_database(client, db_path, monkeypatch):
    prompts = []
    monkeypatch.setattr("builtins.input", lambda prompt: prompts.append(prompt) or "yes")
    seed.main([])
    assert prompts == [
        f"This deletes all the data in {db_path} and loads the sample data. Type yes to continue. "
    ]
    assert len(client.get("/api/organizations").json()) == 12


def test_command_question_names_the_shared_host_never_the_password(monkeypatch, capsys):
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql://postgres.abcd:s3cret-pass@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
    )
    prompts = []
    monkeypatch.setattr("builtins.input", lambda prompt: prompts.append(prompt) or "no")
    assert seed.main([]) == 0
    assert prompts == [
        (
            "This deletes all the data in the shared database at "
            "aws-0-eu-west-1.pooler.supabase.com, for everyone on the team, "
            "and loads the sample data. Type yes to continue. "
        )
    ]
    assert "s3cret-pass" not in capsys.readouterr().out


def test_command_local_question_names_the_local_file(monkeypatch):
    # Answering no, so the developer's own data/accountable.db is never touched.
    prompts = []
    monkeypatch.setattr("builtins.input", lambda prompt: prompts.append(prompt) or "no")
    assert seed.main(["--local"]) == 0
    assert prompts == [
        (
            "This deletes all the data in data/accountable.db and loads the sample data. "
            "Type yes to continue. "
        )
    ]


def test_command_without_database_url_names_it(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert seed.main(["--yes"]) == 1
    assert "DATABASE_URL" in capsys.readouterr().err


def test_reset_keeps_people(seeded):
    person = {
        "id": "someone",
        "email": "someone@example.com",
        "display_name": "Someone",
        "created_at": datetime(2026, 12, 1, 9),
        "updated_at": datetime(2026, 12, 1, 9),
    }
    seeded.execute(insert(people), person)
    seed.reset(seeded)
    assert rows(seeded, people) == [person]


def test_no_one_is_recorded_on_the_sample_data(seeded):
    for table in db.RECORD_TABLES:
        assert all(r["created_by"] is None and r["updated_by"] is None for r in rows(seeded, table))


def test_command_with_yes_replaces_all_data(client, conn):
    client.post("/api/organizations", json={"name": "Gone after reset"})
    assert seed.main(["--yes"]) == 0
    names = {o["name"] for o in client.get("/api/organizations").json()}
    assert "Gone after reset" not in names
    assert len(names) == 12


def test_large_set(client, conn):
    assert seed.main(["--yes", "--large"]) == 0

    def count(table):
        return conn.execute(select(func.count()).select_from(table)).scalar_one()

    assert count(organizations) == 50
    assert count(contacts) == 400
    assert count(deals) == 1000
    assert 4900 <= count(activities) <= 5100
    open_share = (
        conn.execute(select(func.count()).where(deals.c.stage.in_(rules.OPEN_STAGES))).scalar_one()
        / 1000
    )
    assert 0.55 <= open_share <= 0.65
    db.dispose_engines()
