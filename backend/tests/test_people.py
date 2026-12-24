"""The people table (decision 20), the shown name and initials (people.md), and GET /api/me."""

import pytest
from conftest import SAM, Person
from sqlalchemy import select

from accountable import auth, db


def stored(conn) -> list[dict]:
    return [dict(row) for row in conn.execute(select(db.people)).mappings()]


def test_a_first_request_adds_the_person(client, conn):
    client.get("/api/me")
    [person] = stored(conn)
    assert (person["id"], person["email"], person["display_name"]) == (
        SAM.id,
        SAM.email,
        SAM.display_name,
    )
    assert person["created_at"] == person["updated_at"]


def test_the_same_email_and_name_write_nothing(client, conn):
    client.get("/api/me")
    first = stored(conn)
    client.get("/api/organizations")
    client.get("/api/me")
    assert stored(conn) == first


@pytest.mark.parametrize(
    "changed",
    [
        Person(SAM.id, SAM.email, "Samuel Lee"),
        Person(SAM.id, "sam.lee@example.com", SAM.display_name),
        Person(SAM.id, SAM.email, None),
    ],
    ids=["new name", "new email", "name removed"],
)
def test_a_new_name_or_email_updates_the_row(client, conn, as_person, changed):
    client.get("/api/me")
    [before] = stored(conn)
    as_person(changed)
    client.get("/api/me")
    [after] = stored(conn)
    assert (after["email"], after["display_name"]) == (changed.email, changed.display_name)
    assert after["created_at"] == before["created_at"]
    assert after["updated_at"] > before["updated_at"]


def test_two_first_requests_at_once_leave_one_row(client, conn, monkeypatch):
    client.get("/api/me")
    # The second request looked before the first one's row was saved.
    monkeypatch.setattr(auth, "_stored", lambda _conn, _id: None)
    assert client.get("/api/me").status_code == 200
    assert [p["id"] for p in stored(conn)] == [SAM.id]


@pytest.mark.parametrize(
    ("display_name", "kept"),
    [("  Maria Lopez  ", "Maria Lopez"), ("   ", None), ("", None), ("x" * 250, "x" * 200)],
    ids=["trimmed", "blank", "empty", "too long"],
)
def test_the_display_name_is_kept_tidy(client, conn, as_person, display_name, kept):
    as_person(Person(SAM.id, SAM.email, display_name))
    client.get("/api/me")
    assert stored(conn)[0]["display_name"] == kept


def test_a_display_name_that_is_not_text_is_ignored(client, conn, token_for):
    token = token_for(SAM, user_metadata={"display_name": 42})
    client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert stored(conn)[0]["display_name"] is None


@pytest.mark.parametrize(
    ("display_name", "email", "name"),
    [
        ("Maria Lopez", "maria@example.com", "Maria Lopez"),
        (None, "sam@example.com", "sam@example.com"),
    ],
)
def test_the_shown_name_is_the_display_name_or_the_email(display_name, email, name):
    assert auth.shown_name(display_name, email) == name


@pytest.mark.parametrize(
    ("display_name", "email", "expected"),
    [
        ("Maria Lopez", "maria@example.com", "ML"),
        ("Cher", "cher@example.com", "C"),
        ("ana maría de la cruz", "ana@example.com", "AC"),
        (None, "maria.lopez@example.com", "ML"),
        (None, "sam@example.com", "S"),
        (None, "jo-ann_smith@example.com", "JS"),
        (None, ".sam.@example.com", "S"),
        (None, "...@example.com", ""),
    ],
)
def test_initials(display_name, email, expected):
    assert auth.initials(display_name, email) == expected


def test_me(client):
    assert client.get("/api/me").json() == {
        "id": SAM.id,
        "name": "Sam Lee",
        "email": "sam@example.com",
        "initials": "SL",
    }


def test_me_without_a_display_name(client, as_person):
    as_person(Person("someone-new", "jo-ann_smith@example.com"))
    assert client.get("/api/me").json() == {
        "id": "someone-new",
        "name": "jo-ann_smith@example.com",
        "email": "jo-ann_smith@example.com",
        "initials": "JS",
    }
