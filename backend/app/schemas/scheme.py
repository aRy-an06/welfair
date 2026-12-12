from pydantic import BaseModel, ConfigDict


class RequiredDocumentSchema(BaseModel):
    name: str
    why_required: str
    where_to_obtain: str
    mandatory: bool = True


class SchemeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    short_name: str
    description: str
    department: str
    category: str
    level: str
    state_applicability: list[str]
    beneficiary_details: str
    min_age: int | None = None
    max_age: int | None = None
    income_limit: int | None = None
    occupations: list[str]
    employment_statuses: list[str]
    education_levels: list[str]
    genders: list[str]
    residence_types: list[str]
    social_categories: list[str]
    disability_required: bool
    family_conditions: list[str]
    eligibility_conditions: list[str]
    benefits: list[str]
    required_documents: list[RequiredDocumentSchema]
    application_method: str
    application_process: list[str]
    official_url: str | None = None
    physical_office: str | None = None
    important_conditions: list[str]
    tracking_info: str | None = None
    grievance_info: str | None = None
    official_source: str
    last_verified: str
    verification_status: str
