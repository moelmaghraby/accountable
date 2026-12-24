"""Add people, and who added and last changed each record. Close the tables to Supabase's Data API.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-23
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
WHO_COLUMNS = ("created_by", "updated_by")
# Every table, so the publishable key can't read or change any of them (decision 25).
ALL_TABLES = ("people", *RECORD_TABLES, "alembic_version")


def _is_postgres() -> bool:
    return op.get_context().dialect.name == "postgresql"


def _who_column(table: str, name: str) -> sa.Column:
    # SQLite can't add a foreign key to a table that exists, short of copying the
    # table, which with foreign keys on would cascade-delete its rows. Only Postgres,
    # which holds the team's data, gets the link to people.
    if not _is_postgres():
        return sa.Column(name, sa.Text)
    return sa.Column(name, sa.Text, sa.ForeignKey("people.id", name=f"fk_{table}_{name}"))


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.Text, primary_key=True),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("display_name", sa.String(200)),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    )
    for table in RECORD_TABLES:
        for name in WHO_COLUMNS:
            op.add_column(table, _who_column(table, name))
            op.create_index(f"ix_{table}_{name}", table, [name])

    if _is_postgres():
        # Sums of value_cents * probability overflow a 32-bit integer (SQLite's are 64-bit).
        op.alter_column(
            "deals",
            "value_cents",
            type_=sa.BigInteger,
            existing_type=sa.Integer,
            existing_nullable=False,
        )
        # SQLAlchemy has no form for this: the second exception to "no raw SQL".
        for table in ALL_TABLES:
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    if _is_postgres():
        for table in ALL_TABLES:
            op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
        op.alter_column(
            "deals",
            "value_cents",
            type_=sa.Integer,
            existing_type=sa.BigInteger,
            existing_nullable=False,
        )
    for table in RECORD_TABLES:
        for name in WHO_COLUMNS:
            op.drop_index(f"ix_{table}_{name}", table_name=table)
            op.drop_column(table, name)
    op.drop_table("people")
