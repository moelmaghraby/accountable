"""Activities: create, update, delete, and system entries (ACT-1, ACT-3, ACT-4)."""

from datetime import timedelta

from conftest import TODAY


def test_create_on_contact_and_on_deal(client, make):
    contact = make.contact(name="Ana")
    deal = make.deal(name="Big one")
    on_contact = make.activity(kind="call", contact_id=contact["id"], description="Intro call")
    on_deal = make.activity(
        kind="email", deal_id=deal["id"], description="Sent proposal", follow_up_date="2026-12-05"
    )
    assert on_contact["contact"] == {"id": contact["id"], "name": "Ana"}
    assert on_contact["deal"] is None
    assert on_contact["is_system"] is False
    assert on_deal["deal"] == {"id": deal["id"], "name": "Big one"}
    assert on_deal["follow_up_date"] == "2026-12-05"
    assert on_deal["follow_up_done"] is False


def test_exactly_one_parent_is_required(client, make):
    contact = make.contact()
    deal = make.deal()
    for body in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}):
        response = client.post("/api/activities", json={"kind": "note", "description": "x", **body})
        assert response.status_code == 422
        assert response.json() == {"errors": {"contact_id": "Choose a contact or a deal"}}


def test_description_and_time_are_required(client, make):
    contact = make.contact()
    base = {"kind": "note", "contact_id": contact["id"]}
    response = client.post("/api/activities", json={**base, "description": "  "})
    assert response.json() == {"errors": {"description": "Enter a description"}}
    response = client.post(
        "/api/activities", json={**base, "description": "x", "occurred_at": None}
    )
    assert response.json() == {"errors": {"occurred_at": "Enter when it happened"}}
    response = client.post("/api/activities", json={**base, "description": "x", "occurred_at": ""})
    assert response.json() == {"errors": {"occurred_at": "Enter when it happened"}}


def test_occurred_at_defaults_to_now(make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    assert activity["occurred_at"].startswith(f"{TODAY.isoformat()}T09:00:")


def test_occurred_at_given_is_kept_as_local_time(make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], occurred_at="2026-11-30T14:30")
    assert activity["occurred_at"].startswith("2026-11-30T14:30:00")


def test_update_user_activity_including_done(make):
    contact = make.contact()
    activity = make.activity(
        contact_id=contact["id"], follow_up_date=(TODAY + timedelta(days=2)).isoformat()
    )
    updated = make.patch("activities", activity["id"], description="Edited", kind="call")
    assert (updated["description"], updated["kind"]) == ("Edited", "call")
    assert make.patch("activities", activity["id"], follow_up_done=True)["follow_up_done"] is True
    assert make.patch("activities", activity["id"], follow_up_done=False)["follow_up_done"] is False


def test_delete_user_activity(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}/timeline").json() == []


def test_system_entries_cannot_be_changed(client, make):
    deal = make.deal(stage="new")
    make.patch("deals", deal["id"], stage="qualified")
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    assert entry["is_system"] is True
    assert (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409


def test_unknown_activity_is_404(client):
    assert client.patch("/api/activities/999", json={"description": "x"}).status_code == 404
    assert client.delete("/api/activities/999").status_code == 404


def test_kind_must_be_a_user_kind(client, make):
    contact = make.contact()
    response = client.post(
        "/api/activities",
        json={"kind": "stage_change", "contact_id": contact["id"], "description": "x"},
    )
    assert response.json() == {"errors": {"kind": "Choose a type"}}
