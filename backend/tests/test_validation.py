"""Validation messages, word for word, in the {"errors": {field: message}} shape (FORM-2)."""

import pytest


def errors(response):
    assert response.status_code == 422, response.text
    return response.json()["errors"]


def test_required_name(client):
    assert errors(client.post("/api/organizations", json={})) == {"name": "Enter a name"}
    assert errors(client.post("/api/organizations", json={"name": "   "})) == {
        "name": "Enter a name"
    }
    assert errors(client.post("/api/contacts", json={"name": None})) == {"name": "Enter a name"}
    assert errors(client.post("/api/deals", json={"stage": "new", "value_cents": 0})) == {
        "name": "Enter a name"
    }


def test_name_cannot_be_cleared_by_patch(client, make):
    org = make.org()
    assert errors(client.patch(f"/api/organizations/{org['id']}", json={"name": ""})) == {
        "name": "Enter a name"
    }
    assert errors(client.patch(f"/api/organizations/{org['id']}", json={"name": None})) == {
        "name": "Enter a name"
    }


@pytest.mark.parametrize(
    "email", ["name@company.com", "Maria.Lopez+crm@sub.company.co.uk", "A@B.IO"]
)
def test_good_emails(client, email):
    assert client.post("/api/contacts", json={"name": "A", "email": email}).status_code == 201


@pytest.mark.parametrize(
    "email", ["name@", "name company.com", "@company.com", "name@company", "na me@company.com"]
)
def test_bad_emails(client, email):
    response = client.post("/api/contacts", json={"name": "A", "email": email})
    assert errors(response) == {"email": "Enter an email address like name@company.com"}


@pytest.mark.parametrize(
    "website", ["northwind.com", "https://northwind.com/about", "NORTHWIND.CO.UK", "http://a-b.io"]
)
def test_good_websites(client, website):
    assert (
        client.post("/api/organizations", json={"name": "A", "website": website}).status_code == 201
    )


@pytest.mark.parametrize("website", ["northwind", "http://", "north wind.com", "northwind.c"])
def test_bad_websites(client, website):
    response = client.post("/api/organizations", json={"name": "A", "website": website})
    assert errors(response) == {"website": "Enter a web address like company.com"}


@pytest.mark.parametrize("value", [-1, None, "lots", 1.5])
def test_value(client, value):
    response = client.post("/api/deals", json={"name": "A", "stage": "new", "value_cents": value})
    assert errors(response) == {"value_cents": "Enter a value of $0 or more"}


def test_value_is_required(client):
    assert errors(client.post("/api/deals", json={"name": "A", "stage": "new"})) == {
        "value_cents": "Enter a value of $0 or more"
    }


@pytest.mark.parametrize("probability", [101, -1, "high", 50.5])
def test_probability(client, probability):
    body = {"name": "A", "stage": "new", "value_cents": 0, "probability": probability}
    assert errors(client.post("/api/deals", json=body)) == {
        "probability": "Enter a probability from 0 to 100"
    }


def test_probability_cannot_be_cleared_by_patch(client, make):
    deal = make.deal()
    assert errors(client.patch(f"/api/deals/{deal['id']}", json={"probability": None})) == {
        "probability": "Enter a probability from 0 to 100"
    }


def test_stage_and_status(client):
    assert errors(
        client.post("/api/deals", json={"name": "A", "stage": "maybe", "value_cents": 0})
    ) == {"stage": "Choose a stage"}
    assert errors(client.post("/api/deals", json={"name": "A", "value_cents": 0})) == {
        "stage": "Choose a stage"
    }
    assert errors(client.post("/api/contacts", json={"name": "A", "status": "vip"})) == {
        "status": "Choose a status"
    }


def test_close_date_of_closed_deal(client, make):
    deal = make.deal(stage="lost")
    assert errors(client.patch(f"/api/deals/{deal['id']}", json={"close_date": ""})) == {
        "close_date": "Enter the close date"
    }


def test_activity_messages(client, make):
    contact = make.contact()
    base = {"kind": "call", "contact_id": contact["id"]}
    assert errors(client.post("/api/activities", json=base)) == {
        "description": "Enter a description"
    }
    assert errors(
        client.post(
            "/api/activities", json={**base, "description": "x", "occurred_at": "not a time"}
        )
    ) == {"occurred_at": "Enter when it happened"}


@pytest.mark.parametrize(
    ("area", "field", "limit"),
    [
        ("organizations", "name", 200),
        ("organizations", "website", 300),
        ("organizations", "industry", 100),
        ("organizations", "notes", 5000),
        ("contacts", "email", 254),
        ("contacts", "phone", 50),
        ("contacts", "job_title", 150),
    ],
)
def test_over_long_text(client, area, field, limit):
    body = {"name": "A", field: "a" * (limit + 1)}
    if field == "website":
        body[field] = "a" * (limit - 3) + ".com"
    if field == "email":
        body[field] = "a" * (limit - 6) + "@ab.com"
    assert errors(client.post(f"/api/{area}", json=body)) == {
        field: f"Use {limit:,} characters or fewer"
    }


def test_over_long_description(client, make):
    contact = make.contact()
    body = {"kind": "note", "contact_id": contact["id"], "description": "a" * 5001}
    assert errors(client.post("/api/activities", json=body)) == {
        "description": "Use 5,000 characters or fewer"
    }


def test_several_errors_at_once(client):
    body = {"name": "", "email": "nope", "status": "vip"}
    assert errors(client.post("/api/contacts", json=body)) == {
        "name": "Enter a name",
        "email": "Enter an email address like name@company.com",
        "status": "Choose a status",
    }
