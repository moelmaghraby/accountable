"""Moves on the board (RULE-14, with RULE-2 to RULE-6 when the stage changes)."""

from datetime import timedelta

import pytest
from conftest import MARIA, SAM, TODAY
from fastapi.testclient import TestClient

from accountable import rules
from accountable.main import app


def column_ids(client, stage):
    board = client.get("/api/pipeline").json()
    return [
        card["id"] for card in next(c for c in board["columns"] if c["stage"] == stage)["cards"]
    ]


def column_of(make, stage, count):
    """Make `count` deals in a column; returns their ids top to bottom."""
    ids = [make.deal(stage=stage)["id"] for _ in range(count)]
    return list(reversed(ids))  # each new deal goes on top


def test_move_within_column_to_top_middle_bottom(client, make):
    a, b, c, d = column_of(make, "proposal", 4)
    make.move(d, "proposal", 0)
    assert column_ids(client, "proposal") == [d, a, b, c]
    make.move(d, "proposal", 2)
    assert column_ids(client, "proposal") == [a, b, d, c]
    make.move(a, "proposal", 3)
    assert column_ids(client, "proposal") == [b, d, c, a]


def test_positions_are_renumbered_without_gaps(client, make, conn):
    a, _, _ = column_of(make, "new", 3)
    make.move(a, "new", 2)
    positions = [
        card["board_position"] for card in client.get("/api/pipeline").json()["columns"][0]["cards"]
    ]
    assert positions == [0, 1, 2]


def test_move_to_another_column_at_a_place(client, make):
    q1, q2, q3 = column_of(make, "qualified", 3)
    p1, p2 = column_of(make, "proposal", 2)
    make.move(q2, "proposal", 1)
    assert column_ids(client, "qualified") == [q1, q3]
    assert column_ids(client, "proposal") == [p1, q2, p2]


def test_move_into_empty_column(client, make):
    (deal,) = column_of(make, "new", 1)
    make.move(deal, "negotiation", 0)
    assert column_ids(client, "negotiation") == [deal]
    assert column_ids(client, "new") == []


def test_position_past_end_is_clamped(client, make):
    a, b = column_of(make, "proposal", 2)
    (n,) = column_of(make, "new", 1)
    make.move(n, "proposal", 99)
    assert column_ids(client, "proposal") == [a, b, n]


def test_entries_only_for_stage_changes(client, make):
    a, _ = column_of(make, "proposal", 2)
    make.move(a, "proposal", 1)
    assert client.get(f"/api/deals/{a}/timeline").json() == []
    make.move(a, "negotiation", 0)
    entries = client.get(f"/api/deals/{a}/timeline").json()
    assert [e["description"] for e in entries] == ["Moved from Proposal to Negotiation"]


def test_move_sets_stage_probability(make):
    deal = make.deal(stage="qualified", probability=33)
    result = make.move(deal["id"], "proposal", 0)
    assert result["deal"]["stage"] == "proposal"
    assert result["deal"]["probability"] == 50


def test_move_into_won_applies_closing_rules(client, make):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", main_contact_id=contact["id"], close_date="2027-02-01")
    result = make.move(deal["id"], "won", 0)
    assert result["deal"]["close_date"] == TODAY.isoformat()
    assert result["deal"]["closed_at"] == TODAY.isoformat()
    assert result["deal"]["probability"] == 100
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_move_within_won_with_hidden_deals(client, make, fixed_clock):
    # Two deals won long ago, now hidden from the board.
    old = [
        make.deal(stage="won", close_date=(TODAY - timedelta(days=d)).isoformat())["id"]
        for d in (200, 120)
    ]
    recent = column_of(make, "won", 3)  # closed today, visible
    assert column_ids(client, "won") == recent
    top, middle, bottom = recent
    make.move(bottom, "won", 1)
    assert column_ids(client, "won") == [top, bottom, middle]

    # The hidden deals stay after the visible ones, in their order.
    rows = client.get("/api/deals").json()
    positions = {d["id"]: d["board_position"] for d in rows}
    visible_positions = [positions[i] for i in (top, bottom, middle)]
    hidden_positions = [positions[i] for i in reversed(old)]  # newer old deal was on top
    assert visible_positions == [0, 1, 2]
    assert sorted(hidden_positions) == [3, 4]
    assert hidden_positions == sorted(hidden_positions)


def test_move_into_won_counts_only_visible_cards(client, make):
    make.deal(stage="won", close_date=(TODAY - timedelta(days=150)).isoformat())
    (visible,) = column_of(make, "won", 1)
    (n,) = column_of(make, "negotiation", 1)
    make.move(n, "won", 1)  # below the one visible card
    assert column_ids(client, "won") == [visible, n]


def test_failed_stage_rules_save_nothing(db_path, fixed_clock, make, monkeypatch):
    contact = make.contact()
    a, _ = column_of(make, "negotiation", 2)
    make.patch("deals", a, main_contact_id=contact["id"])
    before = make.get("/pipeline")

    def broken(*_args, **_kwargs):
        raise RuntimeError("status change failed")

    monkeypatch.setattr(rules, "change_status", broken)
    signed_in = dict(make.client.headers)
    with TestClient(app, raise_server_exceptions=False, headers=signed_in) as failing:
        response = failing.post(f"/api/deals/{a}/move", json={"stage": "won", "position": 0})
    assert response.status_code == 500
    assert make.get("/pipeline") == before
    assert make.get(f"/deals/{a}/timeline") == []


def test_response_totals_equal_pipeline(client, make):
    for stage, value in [
        ("new", 100_00),
        ("proposal", 333_33),
        ("negotiation", 999_99),
        ("won", 5_000_00),
    ]:
        make.deal(stage=stage, value_cents=value)
    deal = make.deal(stage="qualified", value_cents=1_234_56)
    result = make.move(deal["id"], "proposal", 1)
    board = client.get("/api/pipeline").json()
    assert result["totals"] == board["totals"]
    assert result["columns"] == [
        {k: c[k] for k in ("stage", "count", "value_cents", "expected_cents")}
        for c in board["columns"]
    ]


@pytest.mark.parametrize(
    "body", [{"stage": "nowhere", "position": 0}, {"stage": "new", "position": -1}]
)
def test_bad_move_is_refused(client, make, body):
    deal = make.deal()
    assert client.post(f"/api/deals/{deal['id']}/move", json=body).status_code == 422


def test_a_move_within_a_column_records_who_moved_it(make, as_person):
    """RULE-17: a move is a change to the moved deal, and only to it."""
    a, b, c = column_of(make, "proposal", 3)
    before = {deal["id"]: deal for deal in make.get("/deals")}
    as_person(MARIA)
    moved = make.move(c, "proposal", 0)["deal"]
    assert moved["updated_by"]["id"] == MARIA.id
    assert moved["created_by"]["id"] == SAM.id
    assert moved["updated_at"] > before[c]["updated_at"]
    after = {deal["id"]: deal for deal in make.get("/deals")}
    for closed_up in (a, b):
        assert after[closed_up]["board_position"] != before[closed_up]["board_position"]
        assert after[closed_up]["updated_by"]["id"] == SAM.id
        assert after[closed_up]["updated_at"] == before[closed_up]["updated_at"]


def test_a_move_to_another_column_records_who_moved_it(client, make, as_person):
    (deal,) = column_of(make, "qualified", 1)
    as_person(MARIA)
    moved = make.move(deal, "proposal", 0)["deal"]
    assert moved["updated_by"]["id"] == MARIA.id
    (entry,) = client.get(f"/api/deals/{deal}/timeline").json()
    assert entry["created_by"] == {"id": MARIA.id, "name": "Maria Lopez"}
