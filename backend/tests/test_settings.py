"""Settings: what's required, the stand-in's guard (decision 22) and the Postgres engine."""

import pytest
from fastapi.testclient import TestClient

from accountable import db, settings
from accountable.main import app
from accountable.settings import SettingsError

SQLITE = "sqlite:///data/accountable.db"
SUPABASE_DB = "postgresql://postgres.abcd:secret@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
STAND_IN_URL = "http://127.0.0.1:8200"


@pytest.fixture
def env(monkeypatch):
    def set_env(**values: str | None) -> None:
        for name, value in values.items():
            if value is None:
                monkeypatch.delenv(name, raising=False)
            else:
                monkeypatch.setenv(name, value)

    return set_env


@pytest.mark.parametrize("missing", ["DATABASE_URL", "SUPABASE_URL"])
def test_a_missing_setting_names_itself(env, missing):
    env(DATABASE_URL=SQLITE, SUPABASE_URL="https://abcd.supabase.co")
    env(**{missing: None})
    with pytest.raises(SettingsError, match=missing):
        settings.check()


def test_a_blank_setting_counts_as_missing(env):
    env(DATABASE_URL="  ")
    with pytest.raises(SettingsError, match="DATABASE_URL"):
        settings.database_url()


def test_the_stand_in_refuses_a_database_that_is_not_sqlite(env):
    env(DATABASE_URL=SUPABASE_DB, SUPABASE_URL=STAND_IN_URL, ACCOUNTABLE_AUTH_STAND_IN="1")
    with pytest.raises(SettingsError, match="ACCOUNTABLE_AUTH_STAND_IN"):
        settings.check()


def test_the_app_refuses_to_start_with_the_stand_in_on_postgres(env):
    env(DATABASE_URL=SUPABASE_DB, SUPABASE_URL=STAND_IN_URL, ACCOUNTABLE_AUTH_STAND_IN="1")
    with pytest.raises(SettingsError), TestClient(app):
        pass


def test_the_stand_in_runs_on_sqlite_over_http(env):
    env(DATABASE_URL=SQLITE, SUPABASE_URL=STAND_IN_URL, ACCOUNTABLE_AUTH_STAND_IN="1")
    settings.check()


def test_without_the_stand_in_supabase_must_be_https(env):
    env(DATABASE_URL=SQLITE, SUPABASE_URL="http://abcd.supabase.co")
    with pytest.raises(SettingsError, match="https"):
        settings.check()


def test_supabase_over_https_with_postgres_is_allowed(env):
    env(DATABASE_URL=SUPABASE_DB, SUPABASE_URL="https://abcd.supabase.co/")
    settings.check()
    assert settings.supabase_url() == "https://abcd.supabase.co"


@pytest.mark.parametrize(
    ("value", "on"),
    [("1", True), ("true", True), ("TRUE", True), ("0", False), ("", False), ("no", False)],
)
def test_stand_in_setting(env, value, on):
    env(ACCOUNTABLE_AUTH_STAND_IN=value)
    assert settings.auth_stand_in() is on


def test_the_stand_in_is_off_when_unset(env):
    env(ACCOUNTABLE_AUTH_STAND_IN=None)
    assert settings.auth_stand_in() is False


def test_publishable_key_is_optional_for_the_backend(env):
    env(SUPABASE_PUBLISHABLE_KEY=None)
    assert settings.publishable_key() is None
    env(SUPABASE_PUBLISHABLE_KEY="sb_publishable_abc")
    assert settings.publishable_key() == "sb_publishable_abc"


@pytest.mark.parametrize("scheme", ["postgresql", "postgres", "postgresql+psycopg"])
def test_postgres_urls_use_psycopg_and_keep_the_rest(env, scheme):
    env(DATABASE_URL=SUPABASE_DB.replace("postgresql", scheme, 1))
    url = settings.database_url()
    assert url.drivername == "postgresql+psycopg"
    assert url.render_as_string(hide_password=False) == SUPABASE_DB.replace(
        "postgresql", "postgresql+psycopg", 1
    )


def test_sqlite_urls_are_kept(env):
    env(DATABASE_URL=SQLITE)
    assert settings.database_url().render_as_string() == SQLITE


def test_postgres_engine_suits_supabases_pooler(env):
    env(DATABASE_URL=SUPABASE_DB)
    url = settings.database_url()
    assert db.engine_options(url) == {
        "pool_pre_ping": True,
        "connect_args": {"prepare_threshold": None},
    }
    engine = db.get_engine()  # made without connecting
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg"
    finally:
        db.dispose_engines()


def test_sqlite_engine_has_no_postgres_options(env):
    env(DATABASE_URL=SQLITE)
    assert db.engine_options(settings.database_url()) == {}
