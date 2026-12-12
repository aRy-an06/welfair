from app.models.scheme import Scheme
from app.schemas.eligibility import EligibilityResult, EligibilityStatus, UserProfileInput
from app.schemas.scheme import SchemeOut

_STATUS_PRIORITY = {
    "Eligible based on available information": 0,
    "Potentially eligible": 1,
    "Insufficient information": 2,
    "Not eligible based on available information": 3,
}


def _norm(value: str | None) -> str:
    return (value or "").strip().lower()


def _norm_list(values: list[str] | None) -> list[str]:
    return [_norm(v) for v in (values or []) if v and v.strip()]


def evaluate_scheme(profile: UserProfileInput, scheme: Scheme) -> EligibilityResult:
    """Deterministically evaluate a user profile against a single scheme's structured rules."""
    satisfied: list[str] = []
    failed: list[str] = []
    missing: list[str] = []

    # 1. State applicability
    applicable_states = _norm_list(scheme.state_applicability)
    if applicable_states and "all india" not in applicable_states:
        if not profile.state or not profile.state.strip():
            missing.append(f"State of residence (required: {', '.join(scheme.state_applicability)})")
        elif _norm(profile.state) in applicable_states:
            satisfied.append(f"Resident of {profile.state.strip()}")
        else:
            failed.append(
                f"State restriction: scheme applies to {', '.join(scheme.state_applicability)}, "
                f"but profile lists {profile.state.strip()}"
            )
    else:
        satisfied.append("Available across India")

    # 2. Age criteria
    if scheme.min_age is not None or scheme.max_age is not None:
        if profile.age is None:
            bounds = []
            if scheme.min_age is not None:
                bounds.append(f"at least {scheme.min_age} years")
            if scheme.max_age is not None:
                bounds.append(f"at most {scheme.max_age} years")
            missing.append(f"Age (required: {' and '.join(bounds)})")
        else:
            min_ok = scheme.min_age is None or profile.age >= scheme.min_age
            max_ok = scheme.max_age is None or profile.age <= scheme.max_age
            if min_ok and max_ok:
                satisfied.append(f"Age {profile.age} meets the age criteria")
            else:
                if not min_ok:
                    failed.append(f"Age {profile.age} is below minimum required age of {scheme.min_age}")
                if not max_ok:
                    failed.append(f"Age {profile.age} exceeds maximum age limit of {scheme.max_age}")

    # 3. Annual family income criteria
    if scheme.income_limit is not None:
        if profile.annual_income is None:
            missing.append(f"Annual family income (limit: Rs. {scheme.income_limit:,})")
        elif profile.annual_income <= scheme.income_limit:
            satisfied.append(
                f"Annual family income (Rs. {profile.annual_income:,}) is within Rs. {scheme.income_limit:,} limit"
            )
        else:
            failed.append(
                f"Annual family income (Rs. {profile.annual_income:,}) exceeds Rs. {scheme.income_limit:,} limit"
            )

    # 4. Occupation criteria
    req_occupations = _norm_list(scheme.occupations)
    if req_occupations:
        if not profile.occupation or not profile.occupation.strip():
            missing.append(f"Occupation (eligible: {', '.join(scheme.occupations)})")
        elif _norm(profile.occupation) in req_occupations:
            satisfied.append(f"Occupation '{profile.occupation.strip()}' matches scheme target group")
        else:
            failed.append(
                f"Occupation '{profile.occupation.strip()}' is outside eligible list ({', '.join(scheme.occupations)})"
            )

    # 5. Employment status criteria
    req_employment = _norm_list(scheme.employment_statuses)
    if req_employment:
        if not profile.employment_status or not profile.employment_status.strip():
            missing.append(f"Employment status (eligible: {', '.join(scheme.employment_statuses)})")
        elif _norm(profile.employment_status) in req_employment:
            satisfied.append(f"Employment status '{profile.employment_status.strip()}' matches")
        else:
            failed.append(
                f"Employment status '{profile.employment_status.strip()}' does not match ({', '.join(scheme.employment_statuses)})"
            )

    # 6. Education level criteria
    req_education = _norm_list(scheme.education_levels)
    if req_education:
        if not profile.education_level or not profile.education_level.strip():
            missing.append(f"Education level (eligible: {', '.join(scheme.education_levels)})")
        elif _norm(profile.education_level) in req_education:
            satisfied.append(f"Education level '{profile.education_level.strip()}' matches")
        else:
            failed.append(
                f"Education level '{profile.education_level.strip()}' does not match ({', '.join(scheme.education_levels)})"
            )

    # 7. Gender criteria
    req_genders = _norm_list(scheme.genders)
    if req_genders:
        if not profile.gender or not profile.gender.strip():
            missing.append(f"Gender (eligible: {', '.join(scheme.genders)})")
        elif _norm(profile.gender) in req_genders:
            satisfied.append(f"Gender criteria ({profile.gender.strip()}) satisfied")
        else:
            failed.append(f"Scheme is restricted to {', '.join(scheme.genders)}")

    # 8. Residence type (Rural / Urban)
    req_residence = _norm_list(scheme.residence_types)
    if req_residence:
        if not profile.residence_type or not profile.residence_type.strip():
            missing.append(f"Residence type (eligible: {', '.join(scheme.residence_types)})")
        elif _norm(profile.residence_type) in req_residence:
            satisfied.append(f"{profile.residence_type.strip()} residence matches scheme requirement")
        else:
            failed.append(
                f"Residence type '{profile.residence_type.strip()}' does not match ({', '.join(scheme.residence_types)})"
            )

    # 9. Social category
    req_categories = _norm_list(scheme.social_categories)
    if req_categories:
        if not profile.social_category or not profile.social_category.strip():
            missing.append(f"Social category (eligible: {', '.join(scheme.social_categories)})")
        elif _norm(profile.social_category) in req_categories:
            satisfied.append(f"Social category '{profile.social_category.strip()}' matches")
        else:
            failed.append(
                f"Social category '{profile.social_category.strip()}' is outside ({', '.join(scheme.social_categories)})"
            )

    # 10. Disability status
    if scheme.disability_required:
        if profile.disability_status is None:
            missing.append("Disability status")
        elif profile.disability_status:
            satisfied.append("Disability criterion satisfied")
        else:
            failed.append("Scheme requires certified disability status")

    # 11. Family circumstances
    req_family = _norm_list(scheme.family_conditions)
    if req_family:
        user_family = set(_norm_list(profile.family_circumstances))
        if not user_family:
            missing.append(f"Family circumstances ({', '.join(scheme.family_conditions)})")
        elif any(cond in user_family for cond in req_family):
            satisfied.append("Relevant family circumstance matches scheme criteria")
        else:
            missing.append(
                f"Confirm whether any apply: {', '.join(c.replace('_', ' ') for c in scheme.family_conditions)}"
            )

    # Determine final deterministic status (never treat missing info as ineligibility)
    status: EligibilityStatus
    if failed:
        status = "Not eligible based on available information"
        explanation = f"Does not meet {len(failed)} criterion/criteria: {failed[0]}"
    elif not missing and satisfied:
        status = "Eligible based on available information"
        explanation = f"Matches all {len(satisfied)} checked eligibility criteria based on your profile."
    elif satisfied and missing:
        status = "Potentially eligible"
        explanation = (
            f"Matches {len(satisfied)} criterion/criteria so far; "
            f"{len(missing)} detail(s) still needed to confirm full eligibility."
        )
    else:
        status = "Insufficient information"
        explanation = "More profile details are needed to evaluate eligibility for this scheme."

    return EligibilityResult(
        scheme_id=scheme.id,
        status=status,
        satisfied_conditions=satisfied,
        failed_conditions=failed,
        missing_information=missing,
        explanation=explanation,
        scheme=SchemeOut.model_validate(scheme),
    )


def evaluate_all_schemes(profile: UserProfileInput, schemes: list[Scheme]) -> list[EligibilityResult]:
    results = [evaluate_scheme(profile, scheme) for scheme in schemes]
    results.sort(key=lambda r: (_STATUS_PRIORITY.get(r.status, 99), -len(r.satisfied_conditions), r.scheme.name))
    return results
