"""What only runs on Postgres, checked without one (Risks 1, 4 and 14): the migrations
rendered as Postgres SQL, and the statements that move the id sequences on."""

import io

import pytest
from alembic import command
from sqlalchemy import func, select
from sqlalchemy.dialects import postgresql

from accountable import db, seed

TABLES = ("people", "organizations", "contacts", "deals", "activities", "alembic_version")


def migrations_as_sql(dialect_name: str) -> str:
    output = io.StringIO()
    config = db.alembic_config(output_buffer=output, dialect_name=dialect_name)
    command.upgrade(config, "head", sql=True)
    return output.getvalue()


@pytest.fixture(scope="module")
def postgres_sql() -> str:
    return migrations_as_sql("postgresql")


@pytest.mark.parametrize("table", TABLES)
def test_every_table_is_closed_to_supabases_data_api(postgres_sql, table):
    assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in postgres_sql


def test_value_cents_is_a_big_integer(postgres_sql):
    assert "ALTER TABLE deals ALTER COLUMN value_cents TYPE BIGINT" in postgres_sql


@pytest.mark.parametrize("table", ["organizations", "contacts", "deals", "activities"])
def test_who_added_and_changed_link_to_people(postgres_sql, table):
    for column in ("created_by", "updated_by"):
        assert f"FOREIGN KEY({column}) REFERENCES people (id)" in postgres_sql
        assert f"CREATE INDEX ix_{table}_{column} ON {table} ({column})" in postgres_sql


def test_no_pragma_reaches_postgres(postgres_sql):
    assert "PRAGMA" not in postgres_sql.upper()


def test_sqlite_gets_no_row_level_security():
    assert "ROW LEVEL SECURITY" not in migrations_as_sql("sqlite")


def compiled(statement) -> str:
    return str(
        statement.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True})
    )


def test_each_record_tables_sequence_starts_after_its_highest_id():
    statements = [compiled(s) for s in seed.id_sequence_resets("postgresql")]
    assert statements == [
        f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
        f"coalesce(max({table}.id), 0) + 1, false) AS setval_1 \nFROM {table}"
        for table in ("organizations", "contacts", "deals", "activities")
    ]


def test_sqlite_needs_no_sequence_statements():
    assert seed.id_sequence_resets("sqlite") == []


@pytest.mark.parametrize("large", [False, True], ids=["standard", "large"])
def test_every_load_of_sample_data_moves_the_sequences_after_inserting(conn, monkeypatch, large):
    calls = []

    def spy(dialect_name: str) -> list:
        organizations_so_far = conn.execute(
            select(func.count()).select_from(db.organizations)
        ).scalar_one()
        calls.append((dialect_name, organizations_so_far))
        return []

    monkeypatch.setattr(seed, "id_sequence_resets", spy)
    seed.reset(conn, large=large)
    assert calls == [("sqlite", 50 if large else 12)]
