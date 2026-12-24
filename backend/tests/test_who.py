"""Who added each record and who last changed it (RULE-17, WHO-2, WHO-3)."""

import pytest
from conftest import MARIA, SAM, Person
from sqlalchemy import select

from accountable import seed
from accountable.db import RECORD_TABLES, deals
from accountable.routers.deals import get_deal

AREAS = ("organizations", "contacts", "deals", "activities")


def ref(person: Person) -> dict:
    """How a response names a person: their display name, or their email."""
    return {"id": person.id, "name": person.display_name or person.email}


@pytest.fixture
def add(make):
    """Adds one record in an area, as whoever the client is signed in as."""
    contact_for_activity = {}

    def add_one(area: str) -> dict:
        if area == "organizations":
            return make.org()
        if area == "contacts":
            return make.contact()
        if area == "deals":
            return make.deal()
        if "id" not in contact_for_activity:
            contact_for_activity.update(make.contact())
        return make.activity(contact_id=contact_for_activity["id"])

    return add_one


CHANGES = {
    "organizations": {"industry": "Logistics"},
    "contacts": {"job_title": "Buyer"},
    "deals": {"value_cents": 250_000},
    "activities": {"description": "Called back"},
}


def read_back(client, area: str, record: dict) -> list[dict]:
    """The record as each read returns it: its page and its list, or its timeline."""
    if area == "activities":
        timeline = client.get(f"/api/contacts/{record['contact_id']}/timeline").json()
        return [entry for entry in timeline if entry["id"] == record["id"]]
    listed = client.get(f"/api/{area}").json()
    return [client.get(f"/api/{area}/{record['id']}").json()] + [
        row for row in listed if row["id"] == record["id"]
    ]


@pytest.mark.parametrize("area", AREAS)
def test_adding_a_record_sets_both_to_that_person(client, add, area):
    record = add(area)
    assert (record["created_by"], record["updated_by"]) == (ref(SAM), ref(SAM))
    reads = read_back(client, area, record)
    assert reads
    for read in reads:
        assert (read["created_by"], read["updated_by"]) == (ref(SAM), ref(SAM))


@pytest.mark.parametrize("area", AREAS)
def test_a_change_by_someone_else_sets_only_updated_by(add, make, as_person, area):
    record = add(area)
    as_person(MARIA)
    changed = make.patch(area, record["id"], **CHANGES[area])
    assert changed["created_by"] == ref(SAM)
    assert changed["updated_by"] == ref(MARIA)
    assert changed["updated_at"] > record["updated_at"]
    assert changed["created_at"] == record["created_at"]


def test_ticking_a_follow_up_done_is_a_change(make, as_person):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], follow_up_date="2026-12-09")
    as_person(MARIA)
    done = make.patch("activities", activity["id"], follow_up_done=True)
    assert done["updated_by"] == ref(MARIA)
    assert done["updated_at"] > activity["updated_at"]


def test_a_status_change_and_its_entry_are_the_changers(client, make, as_person):
    contact = make.contact(status="lead")
    as_person(MARIA)
    changed = make.patch("contacts", contact["id"], status="qualified")
    assert changed["updated_by"] == ref(MARIA)
    (entry,) = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert entry["kind"] == "status_change"
    assert entry["created_by"] == entry["updated_by"] == ref(MARIA)


def test_a_stage_change_in_the_form_is_the_changers(client, make, as_person):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", main_contact_id=contact["id"])
    as_person(MARIA)
    won = make.patch("deals", deal["id"], stage="won")
    assert (won["created_by"], won["updated_by"]) == (ref(SAM), ref(MARIA))
    (stage_entry,) = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert stage_entry["kind"] == "stage_change"
    assert stage_entry["created_by"] == ref(MARIA)
    # RULE-6: winning the deal made its main contact a customer, which is Maria's change too.
    customer = client.get(f"/api/contacts/{contact['id']}").json()
    assert customer["status"] == "customer"
    assert (customer["created_by"], customer["updated_by"]) == (ref(SAM), ref(MARIA))
    status_entry = next(
        e
        for e in client.get(f"/api/contacts/{contact['id']}/timeline").json()
        if e["kind"] == "status_change"
    )
    assert status_entry["created_by"] == ref(MARIA)


def test_a_deal_added_as_won_makes_the_contact_a_customer_as_its_adder(client, make, as_person):
    contact = make.contact(status="lead")
    as_person(MARIA)
    make.deal(stage="won", main_contact_id=contact["id"])
    customer = client.get(f"/api/contacts/{contact['id']}").json()
    assert customer["updated_by"] == ref(MARIA)


def test_cards_making_room_for_a_new_deal_keep_who_changed_them(make, as_person):
    first = make.deal(stage="new")
    as_person(MARIA)
    make.deal(stage="new")  # goes on top, so the first card moves down
    after = make.get(f"/deals/{first['id']}")
    assert after["board_position"] == 1
    assert after["updated_by"] == ref(SAM)
    assert after["updated_at"] == first["updated_at"]


def test_the_name_is_the_email_without_a_display_name(make, as_person):
    nameless = Person("5a1d1a3e-0000-4000-8000-000000000003", "jo-ann@example.com")
    as_person(nameless)
    assert make.org()["created_by"] == {"id": nameless.id, "name": "jo-ann@example.com"}


def test_a_new_display_name_shows_on_what_they_added(make, as_person):
    as_person(MARIA)
    org = make.org()
    renamed = Person(MARIA.id, MARIA.email, "Maria Lopez Diaz")
    as_person(renamed)  # her next sign-in carries the new name
    assert make.get(f"/organizations/{org['id']}")["created_by"]["name"] == "Maria Lopez Diaz"


def test_a_name_stays_after_they_stop_signing_in(make, as_person):
    """WHO-3: someone removed in Supabase keeps their name on what they added."""
    as_person(MARIA)
    org = make.org()
    as_person(SAM)  # Maria never signs in again
    assert make.get(f"/organizations/{org['id']}")["created_by"] == ref(MARIA)


def test_the_sample_data_has_no_one_on_it(client, conn):
    """WHO-2."""
    seed.reset(conn)
    for table in RECORD_TABLES:
        who = conn.execute(select(table.c.created_by, table.c.updated_by)).all()
        assert who, table.name
        assert {tuple(row) for row in who} == {(None, None)}, table.name
    first_deal = conn.execute(select(deals.c.id).limit(1)).scalar_one()
    sample = get_deal(conn, first_deal)
    assert (sample["created_by"], sample["updated_by"]) == (None, None)
