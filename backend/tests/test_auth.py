"""The sign-in check (RULE-16): every route but health refuses without a valid token, and
reads or changes nothing; the person comes from the token alone; the keys are fetched once."""

import base64
import json
import re
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from conftest import ISSUER, KEY_ID, MARIA, SAM, published_key
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from sqlalchemy import select

from accountable import auth, db, seed
from accountable.main import app

WITH_BODY = {"post", "put", "patch"}


def guarded_requests() -> list[tuple[str, str]]:
    """Every method and address under /api the app answers, except health, read from the
    app's own description of its routes, so a route added later is checked too."""
    paths = app.openapi()["paths"]
    return [
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, operations in paths.items()
        if path != "/api/health"
        for method in operations
    ]


def test_the_walk_finds_every_area():
    addresses = {address for _, address in guarded_requests()}
    for expected in ("/api/organizations", "/api/contacts/1", "/api/deals/1/move", "/api/me"):
        assert expected in addresses
    assert len(guarded_requests()) > 25


def everything() -> dict:
    tables = (db.people, *db.RECORD_TABLES)
    with db.get_engine().connect() as conn:
        return {t.name: conn.execute(select(t).order_by(*t.primary_key)).all() for t in tables}


@pytest.fixture
def sample_data(client):
    """The sample data, so a route let through by mistake would have rows to read or change."""
    with db.get_engine().begin() as conn:
        seed.reset(conn)


def _now() -> int:
    return int(time.time())


def unsigned_token() -> str:
    """A token with alg none and no signature, as anyone could write one."""

    def part(data: dict) -> str:
        return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()

    header = {"alg": "none", "typ": "JWT", "kid": KEY_ID}
    claims = {"sub": SAM.id, "email": SAM.email, "aud": "authenticated", "iss": ISSUER}
    return f"{part(header)}.{part({**claims, 'exp': _now() + 3600})}."


BAD_AUTHORIZATION = {
    "no header": lambda token_for: None,
    "not bearer": lambda token_for: f"Basic {token_for(SAM)}",
    "bearer alone": lambda token_for: "Bearer",
    "not a token": lambda token_for: "Bearer not-a-token",
    "expired": lambda token_for: f"Bearer {token_for(SAM, exp=_now() - 1)}",
    "no expiry": lambda token_for: f"Bearer {token_for(SAM, exp=None)}",
    "another key": lambda token_for: (
        f"Bearer {token_for(SAM, key=ec.generate_private_key(ec.SECP256R1()))}"
    ),
    "unknown key id": lambda token_for: f"Bearer {token_for(SAM, headers={'kid': 'other'})}",
    "another project": lambda token_for: (
        f"Bearer {token_for(SAM, iss='https://other-project.supabase.co/auth/v1')}"
    ),
    "not for signed-in people": lambda token_for: f"Bearer {token_for(SAM, aud='anon')}",
    "no person": lambda token_for: f"Bearer {token_for(SAM, sub=None)}",
    "no email": lambda token_for: f"Bearer {token_for(SAM, email=None)}",
    "alg none": lambda token_for: f"Bearer {unsigned_token()}",
    "HS256": lambda token_for: (
        f"Bearer {token_for(SAM, key='a-shared-secret-of-32-bytes-long', algorithm='HS256')}"
    ),
}


@pytest.mark.parametrize("make_authorization", BAD_AUTHORIZATION.values(), ids=BAD_AUTHORIZATION)
def test_every_route_refuses_and_changes_nothing(
    client, sample_data, token_for, make_authorization
):
    authorization = make_authorization(token_for)
    headers = {} if authorization is None else {"Authorization": authorization}
    client.headers.pop("Authorization")
    before = everything()
    for method, address in guarded_requests():
        body = {"json": {}} if method.lower() in WITH_BODY else {}
        response = client.request(method, address, headers=headers, **body)
        assert response.status_code == 401, (method, address, response.text)
        assert response.headers["www-authenticate"] == "Bearer"
    assert everything() == before


def test_health_needs_no_sign_in(client, as_person):
    as_person(None)
    assert client.get("/api/health").json() == {"ok": True}


def test_a_good_token_is_let_in(client):
    assert client.get("/api/me").status_code == 200


def test_rs256_keys_work_too(client, key_server, token_for):
    rsa_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    key_server.keys["rsa"] = rsa_key.public_key()
    token = token_for(SAM, key=rsa_key, algorithm="RS256", headers={"kid": "rsa"})
    response = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200


def test_the_person_comes_from_the_token_alone(client, conn):
    naming_maria = {"created_by": MARIA.id, "updated_by": MARIA.id, "id": MARIA.id}
    headers = {"X-User-Id": MARIA.id, "X-Forwarded-Email": MARIA.email}
    me = client.get("/api/me", params=naming_maria, headers=headers).json()
    assert (me["id"], me["email"]) == (SAM.id, SAM.email)

    org = client.post(
        "/api/organizations",
        json={"name": "Named by Maria", **naming_maria},
        params=naming_maria,
        headers=headers,
    ).json()
    row = conn.execute(select(db.organizations).where(db.organizations.c.id == org["id"])).one()
    assert (row.created_by, row.updated_by) == (SAM.id, SAM.id)
    assert conn.execute(select(db.people.c.id)).scalars().all() == [SAM.id]


def test_keys_are_fetched_once_and_kept(client, key_server):
    for _ in range(3):
        assert client.get("/api/me").status_code == 200
    assert key_server.fetched == [f"{ISSUER}/.well-known/jwks.json"]


def test_an_unknown_key_id_fetches_the_keys_again(client, key_server, token_for):
    assert client.get("/api/me").status_code == 200
    rotated = ec.generate_private_key(ec.SECP256R1())
    key_server.keys["rotated"] = rotated.public_key()
    key_server.seconds += auth.REFETCH_AFTER_SECONDS
    token = token_for(SAM, key=rotated, headers={"kid": "rotated"})
    assert client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert len(key_server.fetched) == 2


def test_made_up_key_ids_dont_fetch_each_time(client, key_server, token_for):
    assert client.get("/api/me").status_code == 200
    for kid in ("made-up-1", "made-up-2"):
        token = token_for(SAM, headers={"kid": kid})
        response = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401
    assert len(key_server.fetched) == 1
    key_server.seconds += auth.REFETCH_AFTER_SECONDS
    token = token_for(SAM, headers={"kid": "made-up-3"})
    client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert len(key_server.fetched) == 2


def test_unreachable_keys_answer_503_and_write_nothing(client, key_server, conn):
    key_server.down = True
    response = client.post("/api/organizations", json={"name": "Not saved"})
    assert response.status_code == 503
    assert response.json() == {"detail": "Couldn't reach the sign-in service"}
    assert conn.execute(select(db.organizations)).all() == []
    assert conn.execute(select(db.people)).all() == []


def test_kept_keys_work_while_supabase_is_unreachable(client, key_server):
    assert client.get("/api/me").status_code == 200
    key_server.down = True
    assert client.get("/api/me").status_code == 200


def test_a_bad_key_set_counts_as_unreachable(client, key_server, monkeypatch):
    monkeypatch.setattr(key_server, "key_set", lambda url: {"keys": "not a list"})
    keys = auth.SigningKeys(fetch=key_server.key_set)
    monkeypatch.setattr(auth, "signing_keys", keys)
    assert client.get("/api/me").status_code == 503


@pytest.fixture
def local_supabase(monkeypatch, signing_key):
    """A key set served on this computer, for the real fetch. Yields the requests it got."""
    key_set = json.dumps({"keys": [published_key(KEY_ID, signing_key.public_key())]}).encode()
    seen = []

    class KeySet(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append((self.path, self.headers.get("apikey")))
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(key_set)

        def log_message(self, format: str, *args) -> None:
            """Quiet: the test output is no place for a request log."""

    server = HTTPServer(("127.0.0.1", 0), KeySet)
    threading.Thread(target=server.serve_forever, args=(0.01,), daemon=True).start()
    monkeypatch.setenv("SUPABASE_URL", f"http://127.0.0.1:{server.server_port}")
    yield seen
    server.shutdown()
    server.server_close()


def test_the_keys_are_fetched_from_the_project(local_supabase, monkeypatch):
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    key = auth.SigningKeys().find(KEY_ID)
    assert key is not None and key.algorithm_name == "ES256"
    assert local_supabase == [("/auth/v1/.well-known/jwks.json", "sb_publishable_test")]


def test_a_refused_connection_counts_as_unreachable(monkeypatch):
    with socket.socket() as unused:
        unused.bind(("127.0.0.1", 0))
        port = unused.getsockname()[1]
    monkeypatch.setenv("SUPABASE_URL", f"http://127.0.0.1:{port}")
    with pytest.raises(auth.SignInServiceUnreachable):
        auth.SigningKeys().find(KEY_ID)
