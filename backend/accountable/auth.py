"""The one sign-in check (RULE-16), the signed-in person, and the people table (decision 20).

Every route but /api/health depends on `current_person`. It checks the Supabase access
token against the signing keys the project publishes, fetched once and kept, and takes
the person from the token alone, never from the request's body, address or other headers.
"""

import json
import re
import threading
import time
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import Connection, select, update
from sqlalchemy.dialects import postgresql, sqlite

from accountable import clock, settings
from accountable.db import people
from accountable.routers import Conn

# Supabase signs with ES256 by default and can use RS256. Nothing else, so a token
# can't choose "none" or a shared-secret algorithm.
ALGORITHMS = ("ES256", "RS256")
AUDIENCE = "authenticated"
FETCH_TIMEOUT_SECONDS = 5
# A token naming a key we don't know fetches the keys again, at most this often,
# so made-up key ids can't send a request to Supabase each.
REFETCH_AFTER_SECONDS = 30
DISPLAY_NAME_LENGTH = 200  # people.display_name

NOT_SIGNED_IN = HTTPException(
    status_code=401, detail="Sign in to carry on.", headers={"WWW-Authenticate": "Bearer"}
)
# Not 401: nobody should be signed out because the network is down (Risk 8).
UNREACHABLE = HTTPException(status_code=503, detail="Couldn't reach the sign-in service")


# --- the person ---


def shown_name(display_name: str | None, email: str) -> str:
    """Their display name, or their email when they have none (people.md)."""
    return display_name or email


def initials(display_name: str | None, email: str) -> str:
    """The first letters of the first and last words of their name, or of the parts of
    their email before the @, split at dots, dashes and underscores (people.md)."""
    words = display_name.split() if display_name else re.split(r"[._-]+", email.split("@")[0])
    words = [word for word in words if word]
    if not words:
        return ""
    if len(words) == 1:
        return words[0][0].upper()
    return (words[0][0] + words[-1][0]).upper()


@dataclass(frozen=True)
class SignedInPerson:
    """The person making the request, as their token describes them."""

    id: str
    email: str
    display_name: str | None

    @property
    def name(self) -> str:
        return shown_name(self.display_name, self.email)

    @property
    def initials(self) -> str:
        return initials(self.display_name, self.email)


# --- the signing keys ---


class SignInServiceUnreachable(Exception):
    """The project's signing keys couldn't be fetched."""


def _fetch_key_set(url: str) -> dict[str, Any]:
    headers = {"Accept": "application/json"}
    key = settings.publishable_key()
    if key:
        headers["apikey"] = key
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=FETCH_TIMEOUT_SECONDS) as response:
        return json.load(response)


class SigningKeys:
    """The project's published signing keys, fetched on first use and kept. Fetched again
    when a token names a key that isn't among them, as after Supabase rotates its keys."""

    def __init__(
        self,
        fetch: Callable[[str], dict[str, Any]] = _fetch_key_set,
        monotonic: Callable[[], float] = time.monotonic,
    ):
        self._fetch = fetch
        self._monotonic = monotonic
        self._lock = threading.Lock()
        self._url: str | None = None
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None

    def find(self, kid: str) -> jwt.PyJWK | None:
        url = f"{settings.supabase_url()}/auth/v1/.well-known/jwks.json"
        with self._lock:
            if url != self._url:
                self._url, self._keys, self._fetched_at = url, {}, None
            if kid not in self._keys and self._may_fetch():
                self._keys = self._load(url)
                self._fetched_at = self._monotonic()
            return self._keys.get(kid)

    def _may_fetch(self) -> bool:
        return (
            self._fetched_at is None
            or self._monotonic() - self._fetched_at >= REFETCH_AFTER_SECONDS
        )

    def _load(self, url: str) -> dict[str, jwt.PyJWK]:
        try:
            key_set = jwt.PyJWKSet.from_dict(self._fetch(url))
        except (OSError, ValueError, jwt.PyJWKSetError) as error:
            raise SignInServiceUnreachable(url) from error
        return {key.key_id: key for key in key_set.keys if key.key_id}


signing_keys = SigningKeys()


# --- the token ---


def person_from_token(token: str) -> SignedInPerson | None:
    """The person a valid access token for this project names, or None for any other token."""
    try:
        header = jwt.get_unverified_header(token)
        key = signing_keys.find(str(header.get("kid", "")))
        if key is None or key.algorithm_name not in ALGORITHMS:
            return None
        claims = jwt.decode(
            token,
            key,
            algorithms=[key.algorithm_name],
            audience=AUDIENCE,
            issuer=f"{settings.supabase_url()}/auth/v1",
            options={"require": ["exp", "aud", "iss", "sub"]},
        )
    except jwt.PyJWTError:
        return None
    return _person(claims)


def _person(claims: dict[str, Any]) -> SignedInPerson | None:
    person_id, email = claims.get("sub"), claims.get("email")
    if not isinstance(person_id, str) or not person_id or not isinstance(email, str) or not email:
        return None
    metadata = claims.get("user_metadata")
    name = metadata.get("display_name") if isinstance(metadata, dict) else None
    display_name = name.strip()[:DISPLAY_NAME_LENGTH] if isinstance(name, str) else ""
    return SignedInPerson(id=person_id, email=email, display_name=display_name or None)


# --- the people table ---


def remember(conn: Connection, person: SignedInPerson) -> None:
    """Add the person, or update their email and name, only when something has changed."""
    stored = _stored(conn, person.id)
    if stored is None:
        _add(conn, person)
    elif stored != (person.email, person.display_name):
        conn.execute(
            update(people)
            .where(people.c.id == person.id)
            .values(email=person.email, display_name=person.display_name, updated_at=clock.now())
        )


def _stored(conn: Connection, person_id: str) -> tuple[str, str | None] | None:
    row = conn.execute(
        select(people.c.email, people.c.display_name).where(people.c.id == person_id)
    ).first()
    return None if row is None else (row.email, row.display_name)


def _add(conn: Connection, person: SignedInPerson) -> None:
    # Two first requests at once: the second finds the row added and leaves it.
    dialect_insert = postgresql.insert if conn.dialect.name == "postgresql" else sqlite.insert
    now = clock.now()
    conn.execute(
        dialect_insert(people)
        .values(
            id=person.id,
            email=person.email,
            display_name=person.display_name,
            created_at=now,
            updated_at=now,
        )
        .on_conflict_do_nothing(index_elements=[people.c.id])
    )


# --- the check ---

_bearer = HTTPBearer(auto_error=False)


def current_person(
    conn: Conn,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> SignedInPerson:
    """The sign-in check every route but /api/health depends on (RULE-16)."""
    if credentials is None:
        raise NOT_SIGNED_IN
    try:
        person = person_from_token(credentials.credentials)
    except SignInServiceUnreachable:
        raise UNREACHABLE from None
    if person is None:
        raise NOT_SIGNED_IN
    remember(conn, person)
    return person


CurrentPerson = Annotated[SignedInPerson, Depends(current_person)]
