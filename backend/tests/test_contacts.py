"""Contacts: create, read, list, update, delete (CON-1, CON-3)."""


def test_create_defaults_to_lead_and_trims(client, make):
    org = make.org(name="Brightwater")
    contact = make.contact(
        name=" Maria Lopez ", email="maria@brightwater.com", phone="", organization_id=org["id"]
    )
    assert contact["name"] == "Maria Lopez"
    assert contact["status"] == "lead"
    assert contact["phone"] is None
    assert contact["organization_name"] == "Brightwater"


def test_list_has_organization_name(client, make):
    org = make.org(name="Brightwater")
    make.contact(organization_id=org["id"])
    make.contact()
    names = [c["organization_name"] for c in client.get("/api/contacts").json()]
    assert names == ["Brightwater", None]


def test_detail_has_organization_and_deals(client, make):
    org = make.org(name="Brightwater")
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(main_contact_id=contact["id"])
    make.deal()  # someone else's
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization"] == {"id": org["id"], "name": "Brightwater"}
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]


def test_patch_changes_only_fields_sent(client, make):
    contact = make.contact(email="a@b.com", job_title="Buyer")
    updated = make.patch("contacts", contact["id"], phone="555 0101")
    assert updated["email"] == "a@b.com"
    assert updated["job_title"] == "Buyer"
    assert updated["phone"] == "555 0101"


def test_status_change_in_form_writes_timeline_entry(client, make):
    contact = make.contact()
    make.patch("contacts", contact["id"], status="qualified")
    timeline = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert [(a["kind"], a["description"]) for a in timeline] == [
        ("status_change", "Status changed from Lead to Qualified")
    ]
    # The same status again writes nothing.
    make.patch("contacts", contact["id"], status="qualified")
    assert len(client.get(f"/api/contacts/{contact['id']}/timeline").json()) == 1


def test_delete_and_unknown_id(client, make):
    contact = make.contact()
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.patch("/api/contacts/999", json={"name": "X"}).status_code == 404


def test_link_to_missing_organization_is_refused(client):
    response = client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert response.status_code == 422
    assert response.json() == {
        "errors": {"organization_id": "Choose an organization from the list"}
    }
