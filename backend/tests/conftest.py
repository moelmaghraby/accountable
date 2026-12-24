"""Shared fixtures: settings, a fresh database per test, a fixed clock, a signed-in API
client and factories."""

import shutil
import time as wall_clock
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm, RSAAlgorithm
from sqlalchemy import create_engine

from accountable import auth, clock, db
from accountable.main import app

TODAY = date(2026, 12, 2)

# Never a real project: .invalid can't resolve, so nothing here can leave the computer.
SUPABASE_URL = "https://accountable-test.invalid"
ISSUER = f"{SUPABASE_URL}/auth/v1"
KEY_ID = "test-key"


@dataclass(frozen=True)
class Person:
    """Someone signed in through Supabase, as their token describes them."""

    id: str
    email: str
    display_name: str | None = None


SAM = Person("5a1d1a3e-0000-4000-8000-000000000001", "sam@example.com", "Sam Lee")
MARIA = Person("5a1d1a3e-0000-4000-8000-000000000002", "maria@example.com", "Maria Lopez")


@pytest.fixture(scope="session", autouse=True)
def isolated_settings():
    """The tests set every setting they use, whatever the shell or .env holds (RUN-4)."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("SUPABASE_URL", SUPABASE_URL)
        for name in ("DATABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_AUTH_STAND_IN"):
            patch.delenv(name, raising=False)
        yield


@pytest.fixture(scope="session")
def signing_key() -> ec.EllipticCurvePrivateKey:
    """One key for the whole run: making one per test would be slow."""
    return ec.generate_private_key(ec.SECP256R1())


def published_key(kid: str, public_key) -> dict:
    """A public key as Supabase publishes it in the project's key set."""
    if isinstance(public_key, ec.EllipticCurvePublicKey):
        return {**ECAlgorithm.to_jwk(public_key, as_dict=True), "kid": kid, "alg": "ES256"}
    return {**RSAAlgorithm.to_jwk(public_key, as_dict=True), "kid": kid, "alg": "RS256"}


class KeyServer:
    """Stands in for the key set Supabase publishes, so no test fetches anything.
    `keys` maps key ids to public keys; `down` makes fetching fail; `seconds` is the
    clock auth.py uses to space out fetching again."""

    def __init__(self, keys: dict):
        self.keys = keys
        self.down = False
        self.fetched: list[str] = []
        self.seconds = 0.0

    def key_set(self, url: str) -> dict:
        self.fetched.append(url)
        if self.down:
            raise OSError("Network is unreachable")
        return {"keys": [published_key(kid, key) for kid, key in self.keys.items()]}


@pytest.fixture(autouse=True)
def key_server(signing_key, monkeypatch) -> KeyServer:
    """Hands the test key to auth.py: every test signs in against it, offline."""
    server = KeyServer({KEY_ID: signing_key.public_key()})
    keys = auth.SigningKeys(fetch=server.key_set, monotonic=lambda: server.seconds)
    monkeypatch.setattr(auth, "signing_keys", keys)
    return server


@pytest.fixture(scope="session")
def token_for(signing_key):
    """Signs an access token like Supabase's for a person. A claim given as None is left out;
    `key`, `algorithm` and `headers` make the tokens the sign-in check must refuse."""

    def make(person: Person, *, key=signing_key, algorithm="ES256", headers=None, **claims):
        now = int(wall_clock.time())
        metadata = {"display_name": person.display_name} if person.display_name else {}
        payload = {
            "sub": person.id,
            "email": person.email,
            "user_metadata": metadata,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": ISSUER,
            "iat": now,
            "exp": now + 3600,
            **claims,
        }
        payload = {name: value for name, value in payload.items() if value is not None}
        return jwt.encode(
            payload, key, algorithm=algorithm, headers={"kid": KEY_ID, **(headers or {})}
        )

    return make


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
    with engine.begin() as conn:
        db.migrate(conn)
    engine.dispose()
    return path


@pytest.fixture
def db_path(tmp_path, template_db, monkeypatch):
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{path}")
    yield path
    db.dispose_engines()


@pytest.fixture
def fixed_clock(monkeypatch):
    fixed = FixedClock(TODAY)
    monkeypatch.setattr(clock, "today", fixed.today)
    monkeypatch.setattr(clock, "now", fixed.now)
    return fixed


@pytest.fixture
def client(db_path, fixed_clock, token_for):
    """The API, signed in as Sam Lee. `as_person` switches to someone else."""
    signed_in = {"Authorization": f"Bearer {token_for(SAM)}"}
    with TestClient(app, headers=signed_in) as test_client:
        yield test_client


@pytest.fixture
def as_person(client, token_for):
    """Sends the client's next requests as this person, or signed out with None."""

    def switch(person: Person | None) -> None:
        if person is None:
            client.headers.pop("Authorization", None)
        else:
            client.headers["Authorization"] = f"Bearer {token_for(person)}"

    return switch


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
