from sqlalchemy import Boolean, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base


class Scheme(Base):
    __tablename__ = "schemes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    short_name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    department: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    level: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    state_applicability: Mapped[list[str]] = mapped_column(JSON, default=list)
    beneficiary_details: Mapped[str] = mapped_column(Text, nullable=False)

    min_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    income_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    occupations: Mapped[list[str]] = mapped_column(JSON, default=list)
    employment_statuses: Mapped[list[str]] = mapped_column(JSON, default=list)
    education_levels: Mapped[list[str]] = mapped_column(JSON, default=list)
    genders: Mapped[list[str]] = mapped_column(JSON, default=list)
    residence_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    social_categories: Mapped[list[str]] = mapped_column(JSON, default=list)
    disability_required: Mapped[bool] = mapped_column(Boolean, default=False)
    family_conditions: Mapped[list[str]] = mapped_column(JSON, default=list)

    eligibility_conditions: Mapped[list[str]] = mapped_column(JSON, default=list)
    benefits: Mapped[list[str]] = mapped_column(JSON, default=list)
    required_documents: Mapped[list[dict]] = mapped_column(JSON, default=list)
    application_method: Mapped[str] = mapped_column(String(32), nullable=False)
    application_process: Mapped[list[str]] = mapped_column(JSON, default=list)
    official_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    physical_office: Mapped[str | None] = mapped_column(String(500), nullable=True)
    important_conditions: Mapped[list[str]] = mapped_column(JSON, default=list)
    tracking_info: Mapped[str | None] = mapped_column(Text, nullable=True)
    grievance_info: Mapped[str | None] = mapped_column(Text, nullable=True)
    official_source: Mapped[str] = mapped_column(String(500), nullable=False)
    last_verified: Mapped[str] = mapped_column(String(32), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(64), default="Verified")
