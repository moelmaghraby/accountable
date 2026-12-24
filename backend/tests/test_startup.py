"""Startup: creating the database, foreign keys, and keeping data across restarts (SEED-1)."""

from datetime import datetime

import pytest
from alembic import command
from conftest import SAM
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, insert, inspect, select, text

from accountable import db
from accountable.main import app

EVERY_TABLE = {"people", "organizations", "contacts", "deals", "activities", "alembic_version"}


@pytest.fixture
def signed_in(token_for) -> dict:
    return {"Authorization": f"Bearer {token_for(SAM)}"}


@pytest.fixture
def database_at(tmp_path, monkeypatch):
    """Points DATABASE_URL at a file that may not exist yet."""
    path = tmp_path / "fresh" / "accountable.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{path}")
    yield path
    db.dispose_engines()


def count(table) -> int:
    with db.get_engine().connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


@pytest.mark.parametrize("file_exists", [False, True], ids=["no file", "empty file"])
def test_database_with_no_tables_gets_them_and_the_sample_data(
    database_at, fixed_clock, file_exists
):
    if file_exists:
        database_at.parent.mkdir()
        database_at.touch()
    with TestClient(app):
        assert EVERY_TABLE <= set(inspect(db.get_engine()).get_table_names())
        assert count(db.organizations) == 12
        assert count(db.deals) == 40
        assert count(db.people) == 0


def test_database_with_its_tables_is_never_filled_even_when_empty(client):
    assert client.get("/api/organizations").json() == []
    assert count(db.deals) == 0


def test_foreign_keys_are_on(conn):
    # Reading a PRAGMA value back is the only way to check it.
    assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def test_second_start_keeps_data_and_does_not_reseed(database_at, fixed_clock, signed_in):
    with TestClient(app, headers=signed_in) as client:
        org = client.get("/api/organizations").json()[0]
        client.patch(f"/api/organizations/{org['id']}", json={"name": "Renamed before restart"})
        client.post("/api/organizations", json={"name": "Added before restart"})
    db.dispose_engines()

    with TestClient(app, headers=signed_in) as client:
        names = {o["name"] for o in client.get("/api/organizations").json()}
        assert "Renamed before restart" in names
        assert "Added before restart" in names
        assert len(names) == 13
        assert count(db.deals) == 40


def test_database_from_before_people_keeps_its_rows_with_no_one_recorded(database_at, fixed_clock):
    database_at.parent.mkdir()
    engine = create_engine(f"sqlite:///{database_at}")
    created = datetime(2026, 11, 1, 9)
    with engine.begin() as conn:
        command.upgrade(db.alembic_config(connection=conn), "0001")
        conn.execute(
            insert(db.organizations),
            {"id": 1, "name": "From before", "created_at": created, "updated_at": created},
        )
    engine.dispose()

    with TestClient(app):
        with db.get_engine().connect() as conn:
            rows = conn.execute(select(db.organizations)).mappings().all()
        assert [(r["name"], r["created_by"], r["updated_by"]) for r in rows] == [
            ("From before", None, None)
        ]
        assert "people" in inspect(db.get_engine()).get_table_names()
