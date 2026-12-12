import re
import httpx

from app.config import settings
from app.schemas.eligibility import EligibilityResult, UserProfileInput

INDIAN_STATES = [
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
    "Delhi",
]


def extract_profile_from_query(query: str, base_profile: UserProfileInput | None = None) -> UserProfileInput:
    """Deterministically extract structured eligibility fields from a natural-language query."""
    text = query.strip()
    lower = text.lower()
    data = base_profile.model_dump() if base_profile else {}

    # Age extraction: e.g. "45-year-old", "age 45", "45 years old", "i am 22"
    age_match = re.search(r"\b(\d{1,2})\s*(?:-|\s)?(?:year|years|yr|yrs)\s*(?:old)?\b", lower)
    if not age_match:
        age_match = re.search(r"\bage\s*(?:is|:)?\s*(\d{1,2})\b", lower)
    if age_match:
        age_val = int(age_match.group(1))
        if 1 <= age_val <= 110:
            data["age"] = age_val

    # State extraction
    for state in INDIAN_STATES:
        if state.lower() in lower:
            data["state"] = state
            break

    # Income extraction: "1.5 lakh", "2 lakhs", "Rs. 1,50,000", "below 200000"
    lakh_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b", lower)
    if lakh_match:
        data["annual_income"] = int(float(lakh_match.group(1)) * 100_000)
    else:
        num_match = re.search(r"(?:income|rs\.?|inr|rupees?)\s*(?:of|is|below|under|around|:)?\s*([\d,]{4,9})\b", lower)
        if num_match:
            digits = num_match.group(1).replace(",", "")
            if digits.isdigit():
                data["annual_income"] = int(digits)

    # Occupation
    if any(w in lower for w in ["farmer", "kisan", "agriculture", "cultivator", "krishi"]):
        data["occupation"] = "farmer"
    elif any(w in lower for w in ["student", "studying", "college", "school", "university"]):
        data["occupation"] = "student"
    elif any(w in lower for w in ["weaver", "fisherman", "artisan", "labour", "laborer", "worker"]):
        data["occupation"] = "unorganised_worker"

    # Employment status
    if any(w in lower for w in ["unemployed", "jobless", "no job", "looking for job", "not working"]):
        data["employment_status"] = "unemployed"
    elif any(w in lower for w in ["self-employed", "self employed", "business"]):
        data["employment_status"] = "self-employed"

    # Education level
    if any(w in lower for w in ["postgraduate", "post graduate", "masters", "m.tech", "mba", "msc", "ma"]):
        data["education_level"] = "Postgraduate"
    elif any(w in lower for w in ["graduate", "degree", "b.tech", "btech", "bsc", "ba", "bcom", "bca"]):
        data["education_level"] = "Graduate"
    elif "diploma" in lower:
        data["education_level"] = "Diploma"
    elif any(w in lower for w in ["11th", "12th", "puc", "higher secondary", "intermediate"]):
        data["education_level"] = "Higher Secondary (11-12)"

    # Gender
    if any(w in lower for w in ["woman", "female", "girl", "widow", "mother", "lady", "mahila"]):
        data["gender"] = "Female"
    elif any(w in lower for w in ["man", "male", "boy"]):
        data["gender"] = "Male"

    # Residence
    if any(w in lower for w in ["rural", "village", "gram", "panchayat"]):
        data["residence_type"] = "Rural"
    elif any(w in lower for w in ["urban", "city", "town", "metro", "bengaluru", "bangalore"]):
        data["residence_type"] = "Urban"

    # Social category
    if re.search(r"\bsc\b|scheduled caste", lower):
        data["social_category"] = "SC"
    elif re.search(r"\bst\b|scheduled tribe", lower):
        data["social_category"] = "ST"
    elif re.search(r"\bobc\b|backward class", lower):
        data["social_category"] = "OBC"
    elif re.search(r"\bews\b", lower):
        data["social_category"] = "EWS"

    # Family circumstances
    circumstances = set(data.get("family_circumstances") or [])
    if any(w in lower for w in ["bpl", "ration card", "antyodaya"]):
        circumstances.add("bpl_or_ration_card")
    if any(w in lower for w in ["head of household", "head of family", "gruha lakshmi"]):
        circumstances.add("female_head_of_household")
    if any(w in lower for w in ["senior citizen", "elderly", "pension", "old age"]) or (
        data.get("age") is not None and data["age"] >= 60
    ):
        circumstances.add("senior_citizen")
    data["family_circumstances"] = sorted(circumstances)

    return UserProfileInput(**data)


def suggest_missing_questions(profile: UserProfileInput) -> list[str]:
    questions: list[str] = []
    if not profile.state:
        questions.append("Which state do you currently reside in (for example, Karnataka)?")
    if profile.age is None:
        questions.append("What is your age?")
    if profile.annual_income is None:
        questions.append("What is your approximate annual family income in Rupees?")
    if not profile.occupation and not profile.employment_status:
        questions.append("What is your current occupation or employment status (e.g., farmer, student, unemployed)?")
    return questions


async def build_assistant_summary(
    query: str,
    profile: UserProfileInput,
    results: list[EligibilityResult],
    language: str,
) -> tuple[str, bool]:
    """Generate a plain-language summary. Uses optional LLM if configured, otherwise deterministic."""
    eligible = [r for r in results if r.status == "Eligible based on available information"]
    potential = [r for r in results if r.status == "Potentially eligible"]

    deterministic_summary = (
        f"Based on the deterministic eligibility check, you match {len(eligible)} scheme(s) directly "
        f"and are potentially eligible for {len(potential)} more scheme(s)."
    )
    if eligible:
        top_names = ", ".join(r.scheme.short_name for r in eligible[:3])
        deterministic_summary += f" Top matches: {top_names}."
    elif potential:
        top_names = ", ".join(r.scheme.short_name for r in potential[:3])
        deterministic_summary += f" Likely options to check next: {top_names}."
    else:
        deterministic_summary += " Try adding your state, age, occupation, or annual family income to narrow down schemes."

    if not settings.optional_llm_base_url or not settings.optional_llm_model:
        return deterministic_summary, False

    try:
        headers = {"Content-Type": "application/json"}
        if settings.optional_llm_api_key:
            headers["Authorization"] = f"Bearer {settings.optional_llm_api_key}"

        scheme_lines = [
            f"- {r.scheme.name}: {r.status} ({r.explanation})"
            for r in (eligible + potential)[:5]
        ]
        prompt = (
            f"User query: {query}\n"
            f"Extracted profile: {profile.model_dump(exclude_none=True)}\n"
            f"Deterministic results (DO NOT alter these statuses or invent schemes):\n"
            + ("\n".join(scheme_lines) if scheme_lines else "No direct matches yet.")
            + f"\nRespond in 2-3 simple sentences in language code '{language}'."
        )
        payload = {
            "model": settings.optional_llm_model,
            "messages": [
                {
                    "role": "system",
                    "content": "You explain verified Indian government welfare eligibility results simply. Never invent schemes, links, or override deterministic statuses.",
                },
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.2,
            "max_tokens": 220,
        }
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{settings.optional_llm_base_url.rstrip('/')}/chat/completions",
                json=payload,
                headers=headers,
            )
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"].strip()
            if content:
                return content, True
    except Exception:
        pass

    return deterministic_summary, False
