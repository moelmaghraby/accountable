"""Alembic environment, configured in code from accountable.db (no alembic.ini).

Online, the migrations run on the connection the app hands over, or on DATABASE_URL.
Offline, they're rendered as SQL for the dialect named in the config's attributes,
with no database, so the tests can read what Postgres would run.
"""

from alembic import context

from accountable.db import get_engine, metadata

config = context.config
target_metadata = metadata


def run_migrations_offline() -> None:
    context.configure(
        dialect_name=config.attributes["dialect_name"],
        target_metadata=target_metadata,
        literal_binds=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connection = config.attributes.get("connection")
    if connection is None:
        with get_engine().begin() as connection:
            _run(connection)
    else:
        _run(connection)


def _run(connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
