"""Startup: creating the database, foreign keys, and keeping data across restarts."""

from fastapi.testclient import TestClient
from sqlalchemy import func, inspect, select, text

from accountable import db
from accountable.main import app


def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


def test_new_database_gets_every_table_and_the_sample_data(tmp_path, monkeypatch, fixed_clock):
    path = tmp_path / "fresh" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    try:
        with TestClient(app) as client:
            assert path.exists()
            tables = set(inspect(db.get_engine()).get_table_names())
            assert {"organizations", "contacts", "deals", "activities", "alembic_version"} <= tables
            # SEED-1: a new database is filled with the sample data before serving.
            assert len(client.get("/api/organizations").json()) == 12
            assert len(client.get("/api/deals").json()) == 40
    finally:
        db.dispose_engines()


def test_foreign_keys_are_on(conn):
    # Reading a PRAGMA value back is the only way to check it.
    assert conn.execute(text("PRAGMA foreign_keys")).scalar_one() == 1


def test_second_start_keeps_data_and_does_not_reseed(tmp_path, monkeypatch, fixed_clock):
    path = tmp_path / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    try:
        with TestClient(app) as client:
            org = client.get("/api/organizations").json()[0]
            client.patch(f"/api/organizations/{org['id']}", json={"name": "Renamed before restart"})
            client.post("/api/organizations", json={"name": "Added before restart"})
        db.dispose_engines()

        with TestClient(app) as client:
            names = {o["name"] for o in client.get("/api/organizations").json()}
            assert "Renamed before restart" in names
            assert "Added before restart" in names
            assert len(names) == 13
            with db.get_engine().connect() as conn:
                assert conn.execute(select(func.count()).select_from(db.deals)).scalar_one() == 40
    finally:
        db.dispose_engines()
