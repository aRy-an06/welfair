from typing import Literal
from pydantic import BaseModel, Field

from app.schemas.scheme import SchemeOut


EligibilityStatus = Literal[
    "Eligible based on available information",
    "Potentially eligible",
    "Not eligible based on available information",
    "Insufficient information",
]


class UserProfileInput(BaseModel):
    age: int | None = Field(default=None, ge=0, le=120)
    state: str | None = None
    district: str | None = None
    annual_income: int | None = Field(default=None, ge=0)
    occupation: str | None = None
    employment_status: str | None = None
    education_level: str | None = None
    gender: str | None = None
    residence_type: str | None = None
    social_category: str | None = None
    disability_status: bool | None = None
    family_circumstances: list[str] = Field(default_factory=list)


class EligibilityResult(BaseModel):
    scheme_id: str
    status: EligibilityStatus
    satisfied_conditions: list[str]
    failed_conditions: list[str]
    missing_information: list[str]
    explanation: str
    scheme: SchemeOut


class EligibilityEvaluationResponse(BaseModel):
    total_evaluated: int
    eligible_count: int
    potentially_eligible_count: int
    results: list[EligibilityResult]


class AssistantQueryRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000)
    language: str = "en"
    profile: UserProfileInput | None = None


class AssistantQueryResponse(BaseModel):
    extracted_profile: UserProfileInput
    missing_questions: list[str]
    summary: str
    used_llm: bool = False
    disclaimer: str
    results: list[EligibilityResult]
