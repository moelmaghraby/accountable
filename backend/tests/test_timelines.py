"""Timelines (RULE-8)."""


def ids(entries):
    return [e["id"] for e in entries]


def test_deal_timeline_holds_only_its_own_newest_first(client, make):
    deal = make.deal()
    other = make.deal()
    older = make.activity(deal_id=deal["id"], occurred_at="2026-11-01T10:00")
    newer = make.activity(deal_id=deal["id"], occurred_at="2026-11-20T10:00")
    make.activity(deal_id=other["id"])
    assert ids(client.get(f"/api/deals/{deal['id']}/timeline").json()) == [newer["id"], older["id"]]


def test_contact_timeline_includes_main_contact_deals(client, make):
    contact = make.contact()
    deal = make.deal(name="Fleet upgrade", main_contact_id=contact["id"])
    own = make.activity(contact_id=contact["id"], occurred_at="2026-11-10T10:00")
    on_deal = make.activity(deal_id=deal["id"], occurred_at="2026-11-15T10:00")
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert ids(timeline) == [on_deal["id"], own["id"]]
    assert timeline[0]["deal"] == {"id": deal["id"], "name": "Fleet upgrade"}
    assert timeline[1]["deal"] is None


def test_entries_follow_the_current_main_contact(client, make):
    first = make.contact()
    second = make.contact()
    deal = make.deal(main_contact_id=first["id"])
    entry = make.activity(deal_id=deal["id"])
    make.patch("deals", deal["id"], main_contact_id=second["id"])
    assert entry["id"] not in ids(client.get(f"/api/contacts/{first['id']}/timeline").json())
    assert entry["id"] in ids(client.get(f"/api/contacts/{second['id']}/timeline").json())


def test_ties_broken_by_id(client, make):
    contact = make.contact()
    a = make.activity(contact_id=contact["id"], occurred_at="2026-11-10T10:00")
    b = make.activity(contact_id=contact["id"], occurred_at="2026-11-10T10:00")
    assert ids(client.get(f"/api/contacts/{contact['id']}/timeline").json()) == [b["id"], a["id"]]
