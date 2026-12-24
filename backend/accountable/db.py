"""Database engine, table definitions (SQLAlchemy Core), startup and the per-request connection."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any, TextIO

from alembic.config import Config
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    column,
    create_engine,
    event,
    inspect,
    or_,
)
from sqlalchemy.engine import URL

from accountable import settings

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
STATUSES = ("lead", "qualified", "customer")
ACTIVITY_KINDS = ("note", "call", "email", "stage_change", "status_change")
USER_KINDS = ("note", "call", "email")
SYSTEM_KINDS = ("stage_change", "status_change")

metadata = MetaData()

people = Table(
    "people",
    metadata,
    Column("id", Text, primary_key=True),
    Column("email", String(254), nullable=False),
    Column("display_name", String(200)),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)


def _who(name: str) -> Column:
    """Who added or last changed a record (RULE-17). Empty for the sample data (WHO-2)."""
    return Column(name, Text, ForeignKey("people.id"), index=True)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(300)),
    Column("industry", String(100)),
    Column("notes", String(5000)),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _who("created_by"),
    _who("updated_by"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(254)),
    Column("phone", String(50)),
    Column("job_title", String(150)),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _who("created_by"),
    _who("updated_by"),
    CheckConstraint(column("status").in_(STATUSES), name="ck_contacts_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column(
        "main_contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("stage", String(20), nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("closed_at", Date, index=True),
    Column("board_position", Integer, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _who("created_by"),
    _who("updated_by"),
    CheckConstraint(column("stage").in_(STAGES), name="ck_deals_stage"),
    CheckConstraint(column("value_cents") >= 0, name="ck_deals_value"),
    CheckConstraint(column("probability").between(0, 100), name="ck_deals_probability"),
    Index("ix_deals_stage_board_position", "stage", "board_position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", String(5000), nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, server_default="0"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _who("created_by"),
    _who("updated_by"),
    CheckConstraint(column("kind").in_(ACTIVITY_KINDS), name="ck_activities_kind"),
    CheckConstraint(
        or_(
            and_(column("contact_id").is_not(None), column("deal_id").is_(None)),
            and_(column("contact_id").is_(None), column("deal_id").is_not(None)),
        ),
        name="ck_activities_one_parent",
    ),
    Index("ix_activities_follow_up", "follow_up_date", "follow_up_done"),
)


RECORD_TABLES = (organizations, contacts, deals, activities)


def _on_connect(dbapi_connection, _record) -> None:
    # Connection settings, not queries: SQLAlchemy Core has no form for these PRAGMAs.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


def engine_options(url: URL) -> dict[str, Any]:
    """Postgres goes through Supabase's pooler, which can't keep prepared statements,
    and Render's sleep drops idle connections, so each is checked before use."""
    if url.get_backend_name() == "postgresql":
        return {"pool_pre_ping": True, "connect_args": {"prepare_threshold": None}}
    return {}


def _create_engine(url: URL) -> Engine:
    if url.get_backend_name() == "sqlite" and url.database:
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, **engine_options(url))
    if url.get_backend_name() == "sqlite":
        event.listen(engine, "connect", _on_connect)
    return engine


_engines: dict[str, Engine] = {}


def engine_for(url: URL) -> Engine:
    """One engine per database, created on first use."""
    key = url.render_as_string(hide_password=False)
    engine = _engines.get(key)
    if engine is None:
        engine = _engines[key] = _create_engine(url)
    return engine


def get_engine() -> Engine:
    """The engine for DATABASE_URL."""
    return engine_for(settings.database_url())


def dispose_engines() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def alembic_config(output_buffer: TextIO | None = None, **attributes: Any) -> Config:
    """Alembic, configured in code: there's no alembic.ini."""
    config = Config(output_buffer=output_buffer)
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    config.attributes.update(attributes)
    return config


def migrate(conn: Connection) -> None:
    """Bring the database up to the latest schema with Alembic, in the caller's transaction."""
    from alembic import command

    command.upgrade(alembic_config(connection=conn), "head")


def prepare() -> None:
    """Create or update the tables. A database with no tables yet also gets the sample
    data (SEED-1); one that has its tables is never filled again, even when it's empty."""
    from accountable import seed

    with get_engine().begin() as conn:
        is_new = not inspect(conn).get_table_names()
        migrate(conn)
        if is_new:
            seed.load(conn)


def get_conn() -> Iterator[Connection]:
    """One connection and one transaction per request: all saved together, or nothing."""
    with get_engine().begin() as conn:
        yield conn
