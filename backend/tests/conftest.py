"""Shared fixtures: a fresh database per test, a fixed clock, an API client and factories."""

import shutil
from datetime import date, datetime, time, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from accountable import clock, db
from accountable.main import app

TODAY = date(2026, 12, 2)


class FixedClock:
    """Replaces clock.today() and clock.now(). now() moves on a second at each call,
    so entries written one after another keep their order."""

    def __init__(self, today: date):
        self.set(today)

    def set(self, today: date, at: time = time(9, 0)) -> None:
        self._today = today
        self._now = datetime.combine(today, at)

    def today(self) -> date:
        return self._today

    def now(self) -> datetime:
        self._now += timedelta(seconds=1)
        return self._now


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """An empty, migrated database, copied for each test (quicker than migrating each time)."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    engine = create_engine(f"sqlite:///{path}")
    db.migrate(engine)
    engine.dispose()
    return path


@pytest.fixture
def db_path(tmp_path, template_db, monkeypatch):
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    yield path
    db.dispose_engines()


@pytest.fixture
def fixed_clock(monkeypatch):
    fixed = FixedClock(TODAY)
    monkeypatch.setattr(clock, "today", fixed.today)
    monkeypatch.setattr(clock, "now", fixed.now)
    return fixed


@pytest.fixture
def client(db_path, fixed_clock):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def conn(client):
    """A direct connection to the test database, for setting up and checking rows."""
    with db.get_engine().begin() as connection:
        yield connection


def _ok(response, status=(200, 201)):
    assert response.status_code in (status if isinstance(status, tuple) else (status,)), (
        response.text
    )
    return response.json() if response.content else None


class Factory:
    def __init__(self, client: TestClient):
        self.client = client
        self.counter = 0

    def _name(self, prefix: str) -> str:
        self.counter += 1
        return f"{prefix} {self.counter}"

    def org(self, **fields):
        return _ok(
            self.client.post("/api/organizations", json={"name": self._name("Org"), **fields})
        )

    def contact(self, **fields):
        return _ok(
            self.client.post("/api/contacts", json={"name": self._name("Contact"), **fields})
        )

    def deal(self, **fields):
        body = {"name": self._name("Deal"), "stage": "new", "value_cents": 100_000, **fields}
        return _ok(self.client.post("/api/deals", json=body))

    def activity(self, **fields):
        body = {"kind": "note", "description": self._name("Note"), **fields}
        return _ok(self.client.post("/api/activities", json=body))

    def patch(self, area: str, record_id: int, /, **fields):
        return _ok(self.client.patch(f"/api/{area}/{record_id}", json=fields))

    def move(self, deal_id: int, stage: str, position: int):
        return _ok(
            self.client.post(
                f"/api/deals/{deal_id}/move", json={"stage": stage, "position": position}
            )
        )

    def get(self, path: str):
        return _ok(self.client.get(f"/api{path}"))


@pytest.fixture
def make(client):
    return Factory(client)
