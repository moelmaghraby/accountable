"""Settings, read from the environment each time they're asked for.

The backend never reads `.env` itself: the Node scripts load it, and the tests set
their own. Each setting is read when it's needed, so a test can change it.
"""

import os
from urllib.parse import urlsplit

from sqlalchemy.engine import URL, make_url

STAND_IN_ON = ("1", "true")


class SettingsError(Exception):
    """A setting is missing or not allowed, with a message that names it."""


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SettingsError(f"{name} isn't set. Add it to .env, or run npm run dev:local.")
    return value


def database_url() -> URL:
    """DATABASE_URL, with Postgres URLs switched to the psycopg driver."""
    url = make_url(_required("DATABASE_URL"))
    if url.get_backend_name() == "postgresql" or url.drivername == "postgres":
        return url.set(drivername="postgresql+psycopg")
    return url


def supabase_url() -> str:
    return _required("SUPABASE_URL").rstrip("/")


def publishable_key() -> str | None:
    return os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip() or None


def auth_stand_in() -> bool:
    """The stand-in for Supabase Auth (RUN-5), for the tests and npm run dev:local only."""
    return os.environ.get("ACCOUNTABLE_AUTH_STAND_IN", "").strip().lower() in STAND_IN_ON


def check() -> None:
    """Refuse to start without the settings, or with the stand-in near real data (decision 22)."""
    is_sqlite = database_url().get_backend_name() == "sqlite"
    is_https = urlsplit(supabase_url()).scheme == "https"
    if auth_stand_in() and not is_sqlite:
        raise SettingsError(
            "ACCOUNTABLE_AUTH_STAND_IN only works with a SQLite DATABASE_URL, "
            "so the stand-in sign-in can never open the team's database."
        )
    if not auth_stand_in() and not is_https:
        raise SettingsError("SUPABASE_URL must start with https://.")
