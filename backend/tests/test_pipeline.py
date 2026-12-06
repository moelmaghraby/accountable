"""GET /api/pipeline: columns, the 90-day window and totals (PIPE-1, PIPE-2, RULE-9)."""

from datetime import timedelta

from conftest import TODAY

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]


def columns(client):
    return {c["stage"]: c for c in client.get("/api/pipeline").json()["columns"]}


def test_six_columns_in_order_with_today(client):
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == STAGES
    assert board["today"] == TODAY.isoformat()


def test_open_columns_hold_every_open_deal(client, make):
    old = make.deal(stage="proposal", close_date=(TODAY - timedelta(days=400)).isoformat())
    future = make.deal(stage="proposal", close_date=(TODAY + timedelta(days=400)).isoformat())
    undated = make.deal(stage="proposal")
    ids = {card["id"] for card in columns(client)["proposal"]["cards"]}
    assert ids == {old["id"], future["id"], undated["id"]}


def test_won_and_lost_show_last_90_days(client, make):
    for stage in ("won", "lost"):
        in_89 = make.deal(stage=stage, close_date=(TODAY - timedelta(days=89)).isoformat())
        in_90 = make.deal(stage=stage, close_date=(TODAY - timedelta(days=90)).isoformat())
        out_91 = make.deal(stage=stage, close_date=(TODAY - timedelta(days=91)).isoformat())
        ids = {card["id"] for card in columns(client)[stage]["cards"]}
        assert in_89["id"] in ids
        assert in_90["id"] in ids
        assert out_91["id"] not in ids


def test_cards_in_board_order(client, make):
    a = make.deal(stage="new")
    b = make.deal(stage="new")
    c = make.deal(stage="new")
    make.move(a["id"], "new", 1)
    assert [card["id"] for card in columns(client)["new"]["cards"]] == [c["id"], a["id"], b["id"]]


def test_totals(client, make):
    make.deal(stage="new", value_cents=100_00)  # expected 10.00
    make.deal(stage="new", value_cents=333_33)  # 33.333
    make.deal(stage="proposal", value_cents=1_000_01)  # 500.005
    make.deal(stage="won", value_cents=9_999_00)
    make.deal(stage="lost", value_cents=50_00)
    board = client.get("/api/pipeline").json()
    cols = {c["stage"]: c for c in board["columns"]}
    assert (cols["new"]["count"], cols["new"]["value_cents"], cols["new"]["expected_cents"]) == (
        2,
        433_33,
        43_33,
    )
    assert (cols["proposal"]["count"], cols["proposal"]["expected_cents"]) == (1, 500_01)
    assert (cols["won"]["count"], cols["won"]["value_cents"], cols["won"]["expected_cents"]) == (
        1,
        9_999_00,
        9_999_00,
    )
    assert cols["lost"]["expected_cents"] == 0
    # Overall totals count open deals only, rounded once at the end.
    assert board["totals"] == {"count": 3, "value_cents": 1_433_34, "expected_cents": 543_34}
