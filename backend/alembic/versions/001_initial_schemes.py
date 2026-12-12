"""Initial schemes table and indexes

Revision ID: 001_initial_schemes
Revises:
Create Date: 2026-12-12
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "001_initial_schemes"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "schemes" not in inspector.get_table_names():
        op.create_table(
            "schemes",
            sa.Column("id", sa.String(length=64), nullable=False),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("short_name", sa.String(length=120), nullable=False),
            sa.Column("description", sa.Text(), nullable=False),
            sa.Column("department", sa.String(length=255), nullable=False),
            sa.Column("category", sa.String(length=100), nullable=False),
            sa.Column("level", sa.String(length=32), nullable=False),
            sa.Column("state_applicability", sa.JSON(), nullable=False),
            sa.Column("beneficiary_details", sa.Text(), nullable=False),
            sa.Column("min_age", sa.Integer(), nullable=True),
            sa.Column("max_age", sa.Integer(), nullable=True),
            sa.Column("income_limit", sa.Integer(), nullable=True),
            sa.Column("occupations", sa.JSON(), nullable=False),
            sa.Column("employment_statuses", sa.JSON(), nullable=False),
            sa.Column("education_levels", sa.JSON(), nullable=False),
            sa.Column("genders", sa.JSON(), nullable=False),
            sa.Column("residence_types", sa.JSON(), nullable=False),
            sa.Column("social_categories", sa.JSON(), nullable=False),
            sa.Column("disability_required", sa.Boolean(), nullable=False),
            sa.Column("family_conditions", sa.JSON(), nullable=False),
            sa.Column("eligibility_conditions", sa.JSON(), nullable=False),
            sa.Column("benefits", sa.JSON(), nullable=False),
            sa.Column("required_documents", sa.JSON(), nullable=False),
            sa.Column("application_method", sa.String(length=32), nullable=False),
            sa.Column("application_process", sa.JSON(), nullable=False),
            sa.Column("official_url", sa.String(length=500), nullable=True),
            sa.Column("physical_office", sa.String(length=500), nullable=True),
            sa.Column("important_conditions", sa.JSON(), nullable=False),
            sa.Column("tracking_info", sa.Text(), nullable=True),
            sa.Column("grievance_info", sa.Text(), nullable=True),
            sa.Column("official_source", sa.String(length=500), nullable=False),
            sa.Column("last_verified", sa.String(length=32), nullable=False),
            sa.Column("verification_status", sa.String(length=64), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_schemes_id", "schemes", ["id"], unique=False)
        op.create_index("ix_schemes_name", "schemes", ["name"], unique=False)
        op.create_index("ix_schemes_category", "schemes", ["category"], unique=False)
        op.create_index("ix_schemes_level", "schemes", ["level"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_schemes_level", table_name="schemes")
    op.drop_index("ix_schemes_category", table_name="schemes")
    op.drop_index("ix_schemes_name", table_name="schemes")
    op.drop_index("ix_schemes_id", table_name="schemes")
    op.drop_table("schemes")
