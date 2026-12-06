"""Deleting and the delete-impact counts (RULE-10 to RULE-12, DEL-1)."""

from sqlalchemy import func, select

from accountable.db import activities


def test_deleting_organization_keeps_contacts_and_deals(client, make):
    org = make.org()
    contacts = [make.contact(organization_id=org["id"]) for _ in range(4)]
    deals = [make.deal(organization_id=org["id"]) for _ in range(3)]
    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {"contacts": 4, "deals": 3}

    client.delete(f"/api/organizations/{org['id']}")
    for contact in contacts:
        assert client.get(f"/api/contacts/{contact['id']}").json()["organization_id"] is None
    for deal in deals:
        assert client.get(f"/api/deals/{deal['id']}").json()["organization_id"] is None


def test_deleting_contact_deletes_their_activities_keeps_deals(client, make, conn):
    contact = make.contact(status="lead")
    deals = [make.deal(main_contact_id=contact["id"]) for _ in range(2)]
    for _ in range(5):
        make.activity(contact_id=contact["id"])
    make.patch("contacts", contact["id"], status="qualified")  # a 6th, system entry
    deal_entry = make.activity(deal_id=deals[0]["id"])
    impact = client.get(f"/api/contacts/{contact['id']}/delete-impact").json()
    assert impact == {"activities": 6, "deals": 2}

    client.delete(f"/api/contacts/{contact['id']}")
    assert (
        conn.execute(
            select(func.count()).where(activities.c.contact_id == contact["id"])
        ).scalar_one()
        == 0
    )
    for deal in deals:
        assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] is None
    assert [e["id"] for e in client.get(f"/api/deals/{deals[0]['id']}/timeline").json()] == [
        deal_entry["id"]
    ]


def test_deleting_deal_deletes_its_activities(client, make, conn):
    deal = make.deal(stage="new")
    for _ in range(7):
        make.activity(deal_id=deal["id"])
    make.patch("deals", deal["id"], stage="qualified")
    make.patch("deals", deal["id"], stage="proposal")
    impact = client.get(f"/api/deals/{deal['id']}/delete-impact").json()
    assert impact == {"activities": 9}

    client.delete(f"/api/deals/{deal['id']}")
    assert (
        conn.execute(select(func.count()).where(activities.c.deal_id == deal["id"])).scalar_one()
        == 0
    )
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_counts_of_zero(client, make):
    org = make.org()
    contact = make.contact()
    deal = make.deal()
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {
        "contacts": 0,
        "deals": 0,
    }
    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {
        "activities": 0,
        "deals": 0,
    }
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {"activities": 0}
