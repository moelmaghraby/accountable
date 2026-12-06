"""Organizations: create, read, list, update, delete (ORG-1, ORG-2)."""


def test_create_read_list(client, make):
    created = make.org(
        name="  Northwind Traders  ", website="northwind.com", industry="Retail", notes=""
    )
    assert created["name"] == "Northwind Traders"  # trimmed
    assert created["notes"] is None  # empty optional text becomes null
    assert created["website"] == "northwind.com"
    assert created["created_at"].startswith("2026-12-02T")
    assert created["created_at"][-6] in "+-"  # sent with the local offset

    listed = client.get("/api/organizations").json()
    assert [o["name"] for o in listed] == ["Northwind Traders"]
    assert listed[0]["contact_count"] == 0
    assert listed[0]["open_deal_count"] == 0
    assert listed[0]["open_value_cents"] == 0

    detail = client.get(f"/api/organizations/{created['id']}").json()
    assert detail["name"] == "Northwind Traders"
    assert detail["contacts"] == [] and detail["deals"] == []


def test_list_counts_and_open_value(client, make):
    org = make.org()
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"], stage="new", value_cents=100_00)
    make.deal(organization_id=org["id"], stage="proposal", value_cents=250_00)
    make.deal(organization_id=org["id"], stage="won", value_cents=1_000_00)
    make.deal(organization_id=org["id"], stage="lost", value_cents=500_00)
    item = client.get("/api/organizations").json()[0]
    assert item["contact_count"] == 2
    assert item["open_deal_count"] == 2
    assert item["open_value_cents"] == 350_00


def test_detail_lists_contacts_deals_and_figures(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"], job_title="Buyer", status="qualified")
    open_deal = make.deal(organization_id=org["id"], stage="proposal", value_cents=200_00)
    make.deal(organization_id=org["id"], stage="won", value_cents=900_00)
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert detail["contacts"] == [
        {"id": contact["id"], "name": contact["name"], "job_title": "Buyer", "status": "qualified"}
    ]
    assert {d["id"] for d in detail["deals"]} >= {open_deal["id"]}
    assert len(detail["deals"]) == 2
    assert detail["open_value_cents"] == 200_00
    assert detail["won_value_cents"] == 900_00


def test_patch_changes_only_fields_sent(client, make):
    org = make.org(name="Acme", website="acme.com", industry="Software")
    updated = make.patch("organizations", org["id"], industry="Logistics")
    assert updated["name"] == "Acme"
    assert updated["website"] == "acme.com"
    assert updated["industry"] == "Logistics"
    cleared = make.patch("organizations", org["id"], website="   ")
    assert cleared["website"] is None


def test_delete(client, make):
    org = make.org()
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_unknown_id_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999/delete-impact").status_code == 404


def test_detail_lists_open_deals_by_close_date_then_closed_deals_newest_first(client, make):
    org = make.org()

    def deal(stage, close_date):
        return make.deal(
            organization_id=org["id"], stage=stage, value_cents=100_00, close_date=close_date
        )["id"]

    undated = deal("new", None)
    later = deal("new", "2027-03-01")
    sooner = deal("negotiation", "2027-01-15")
    old_win = deal("won", "2026-06-01")
    recent_loss = deal("lost", "2026-11-20")
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [d["id"] for d in detail["deals"]] == [sooner, later, undated, recent_loss, old_win]
