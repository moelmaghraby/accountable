"""Deals: create, read, list, update, delete, and stage changes through PATCH (RULE-1 to RULE-7)."""

from datetime import date, timedelta

from conftest import TODAY


def timeline(client, kind, record_id):
    return client.get(f"/api/{kind}/{record_id}/timeline").json()


def test_create_list_and_names(client, make):
    org = make.org(name="Halcyon Health")
    contact = make.contact(name="Priya Shah")
    deal = make.deal(
        name=" Clinic rollout ",
        organization_id=org["id"],
        main_contact_id=contact["id"],
        value_cents=12_500_00,
    )
    assert deal["name"] == "Clinic rollout"
    assert deal["organization_name"] == "Halcyon Health"
    assert deal["main_contact_name"] == "Priya Shah"
    assert deal["expected_cents"] == 1_250_00  # 10% of $12,500
    listed = client.get("/api/deals").json()
    assert listed[0]["id"] == deal["id"]
    assert listed[0]["is_late"] is False


def test_new_deal_takes_stage_probability_unless_given(make):
    assert make.deal(stage="new")["probability"] == 10
    assert make.deal(stage="qualified")["probability"] == 25
    assert make.deal(stage="proposal")["probability"] == 50
    assert make.deal(stage="negotiation")["probability"] == 75
    assert make.deal(stage="proposal", probability=60)["probability"] == 60


def test_new_deal_goes_to_top_of_column(client, make):
    first = make.deal(stage="proposal")
    second = make.deal(stage="proposal")
    column = next(
        c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "proposal"
    )
    assert [card["id"] for card in column["cards"]] == [second["id"], first["id"]]


def test_new_deal_in_won_is_dated_today_and_makes_customer(client, make):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="won", main_contact_id=contact["id"])
    assert deal["close_date"] == TODAY.isoformat()
    assert deal["closed_at"] == TODAY.isoformat()
    assert deal["probability"] == 100
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    # Creating writes no "Moved from" entry, since nothing moved.
    assert timeline(client, "deals", deal["id"]) == []


def test_is_late(client, make):
    late = make.deal(stage="proposal", close_date=(TODAY - timedelta(days=1)).isoformat())
    due_today = make.deal(stage="proposal", close_date=TODAY.isoformat())
    assert late["is_late"] is True
    assert due_today["is_late"] is False
    flags = {d["id"]: d["is_late"] for d in client.get("/api/deals").json()}
    assert flags == {late["id"]: True, due_today["id"]: False}


def test_patch_changes_only_fields_sent(make):
    deal = make.deal(stage="proposal", value_cents=500_00, close_date="2027-01-15")
    updated = make.patch("deals", deal["id"], name="Renamed")
    assert updated["value_cents"] == 500_00
    assert updated["close_date"] == "2027-01-15"
    assert updated["probability"] == 50


def test_unknown_id_is_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.patch("/api/deals/999", json={"name": "X"}).status_code == 404
    assert (
        client.post("/api/deals/999/move", json={"stage": "new", "position": 0}).status_code == 404
    )
    assert client.get("/api/deals/999/timeline").status_code == 404


# --- Stage changes through PATCH -------------------------------------------------


def test_stage_change_sets_stage_probability_replacing_hand_set_one(make):
    deal = make.deal(stage="qualified", probability=40)
    assert make.patch("deals", deal["id"], stage="proposal")["probability"] == 50


def test_probability_change_alone_is_kept(make):
    deal = make.deal(stage="proposal")
    assert make.patch("deals", deal["id"], probability=65)["probability"] == 65
    assert make.patch("deals", deal["id"], name="Still 65")["probability"] == 65


def test_stage_and_probability_in_one_save_keeps_given_probability(make):
    deal = make.deal(stage="qualified")
    assert make.patch("deals", deal["id"], stage="negotiation", probability=90)["probability"] == 90


def test_to_won_or_lost_sets_close_date_and_closed_at_today(make):
    for stage in ("won", "lost"):
        deal = make.deal(stage="proposal", close_date="2027-03-01")
        closed = make.patch("deals", deal["id"], stage=stage)
        assert closed["close_date"] == TODAY.isoformat()
        assert closed["closed_at"] == TODAY.isoformat()
        assert closed["probability"] == (100 if stage == "won" else 0)


def test_close_date_given_with_closing_is_kept(make):
    deal = make.deal(stage="negotiation")
    closed = make.patch("deals", deal["id"], stage="won", close_date="2026-11-28")
    assert closed["close_date"] == "2026-11-28"
    assert closed["closed_at"] == "2026-11-28"


def test_editing_close_date_of_closed_deal_moves_closed_at(make):
    deal = make.deal(stage="proposal")
    make.patch("deals", deal["id"], stage="won")
    edited = make.patch("deals", deal["id"], close_date="2026-11-20")
    assert edited["close_date"] == "2026-11-20"
    assert edited["closed_at"] == "2026-11-20"


def test_reopening_keeps_close_date_clears_closed_at_and_is_late(make, fixed_clock):
    deal = make.deal(stage="proposal")
    make.patch("deals", deal["id"], stage="won")
    fixed_clock.set(TODAY + timedelta(days=10))
    reopened = make.patch("deals", deal["id"], stage="negotiation")
    assert reopened["probability"] == 75
    assert reopened["closed_at"] is None
    assert reopened["close_date"] == TODAY.isoformat()
    assert reopened["is_late"] is True  # decision 4


def test_each_stage_change_writes_moved_from_entry(client, make):
    deal = make.deal(stage="proposal")
    make.patch("deals", deal["id"], stage="negotiation")
    make.patch("deals", deal["id"], name="No stage change")
    entries = timeline(client, "deals", deal["id"])
    assert [(e["kind"], e["description"], e["is_system"]) for e in entries] == [
        ("stage_change", "Moved from Proposal to Negotiation", True)
    ]


def test_to_won_makes_qualified_contact_customer(client, make):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", main_contact_id=contact["id"])
    make.patch("deals", deal["id"], stage="won")
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    own_entries = [
        e for e in timeline(client, "contacts", contact["id"]) if e["contact_id"] == contact["id"]
    ]
    assert [e["description"] for e in own_entries] == ["Status changed from Qualified to Customer"]


def test_existing_customer_gets_no_entry(client, make):
    contact = make.contact(status="customer")
    deal = make.deal(stage="negotiation", main_contact_id=contact["id"])
    make.patch("deals", deal["id"], stage="won")
    own_entries = [
        e for e in timeline(client, "contacts", contact["id"]) if e["contact_id"] == contact["id"]
    ]
    assert own_entries == []


def test_reopening_leaves_status(client, make):
    contact = make.contact(status="lead")
    deal = make.deal(stage="negotiation", main_contact_id=contact["id"])
    make.patch("deals", deal["id"], stage="won")
    make.patch("deals", deal["id"], stage="proposal")
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_main_contact_set_in_same_save_as_win_becomes_customer(client, make):
    contact = make.contact()
    deal = make.deal(stage="negotiation")
    make.patch("deals", deal["id"], stage="won", main_contact_id=contact["id"])
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_clearing_close_date_of_won_deal_is_refused(client, make):
    deal = make.deal(stage="won")
    response = client.patch(f"/api/deals/{deal['id']}", json={"close_date": None})
    assert response.status_code == 422
    assert response.json() == {"errors": {"close_date": "Enter the close date"}}


def test_stage_change_in_form_goes_to_top_of_new_column(client, make):
    a = make.deal(stage="proposal")
    b = make.deal(stage="proposal")
    moving = make.deal(stage="qualified")
    make.patch("deals", moving["id"], stage="proposal")
    column = next(
        c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "proposal"
    )
    assert [card["id"] for card in column["cards"]] == [moving["id"], b["id"], a["id"]]


def test_close_date_of_open_deal_can_be_cleared(make):
    deal = make.deal(stage="proposal", close_date="2027-01-01")
    assert make.patch("deals", deal["id"], close_date=None)["close_date"] is None


def test_dates_are_plain(make):
    deal = make.deal(stage="proposal", close_date=date(2027, 2, 3).isoformat())
    assert deal["close_date"] == "2027-02-03"
