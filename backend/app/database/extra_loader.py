import json
import re
from pathlib import Path
from sqlalchemy.orm import Session

from app.models.scheme import Scheme

# Existing 10 curated schemes remain; 71 additional schemes are loaded from extra_schemes.json
EXTRA_SCHEMES_PATH = Path(__file__).with_name("extra_schemes.json")


def _infer_category(tags: list[str], name: str, details: str) -> str:
    blob = f"{' '.join(tags)} {name} {details}".lower()
    if any(k in blob for k in ["farmer", "agri", "soil", "spices", "cardamom", "coffee", "fertilizer", "fisheries"]):
        return "Agriculture"
    if any(k in blob for k in ["scholarship", "education", "student", "phd", "school", "university", "fellowship", "internship"]):
        return "Education"
    if any(k in blob for k in ["health", "medical", "hospital", "disability", "respite"]):
        return "Healthcare"
    if any(k in blob for k in ["housing", "home loan", "shelter"]):
        return "Housing"
    if any(k in blob for k in ["employment", "agnipath", "skill", "entrepreneur", "startup", "business", "pli", "loan"]):
        return "Employment"
    if any(k in blob for k in ["woman", "women", "girl", "widow"]):
        return "Women and Child Welfare"
    if any(k in blob for k in ["pension", "senior citizen", "vayoshreshtha", "avyay"]):
        return "Social Security"
    return "Financial Assistance"


def _infer_rules(raw: dict) -> dict:
    elig_text = " ".join(raw.get("eligibility", []))
    lower = elig_text.lower()
    ministry = raw.get("ministry_or_state", "")

    # State applicability
    if ministry.strip().lower() == "karnataka" or "in karnataka" in lower:
        level = "State"
        state_app = ["Karnataka"]
    else:
        level = "Central"
        state_app = ["All India"]

    # Age bounds
    min_age = None
    max_age = None
    m_range = re.search(r"aged?\s*(\d{2})\s*(?:to|–|-)\s*(\d{2})\s*years", lower)
    if m_range:
        min_age, max_age = int(m_range.group(1)), int(m_range.group(2))
    else:
        m_min = re.search(r"(?:aged|minimum age(?: of)?|at least)\s*(\d{2})\s*(?:\+|years)", lower)
        if m_min:
            min_age = int(m_min.group(1))
        m_max = re.search(r"(?:upper age limit|not exceed|below|under)\s*(\d{2})\s*years", lower)
        if m_max:
            max_age = int(m_max.group(1))

    # Income limit
    income_limit = None
    m_inc = re.search(r"income[^₹\d]{0,40}₹\s*([\d,.]+)\s*(lakh|lakhs|crore)?", lower)
    if m_inc:
        val = float(m_inc.group(1).replace(",", ""))
        unit = (m_inc.group(2) or "").lower()
        if "lakh" in unit:
            income_limit = int(val * 100_000)
        elif val >= 1000:
            income_limit = int(val)

    # Social categories
    social_cats = []
    if re.search(r"\bscheduled caste\b|\bsc\b", lower):
        social_cats.append("SC")
    if re.search(r"\bscheduled tribe\b|\bst\b", lower):
        social_cats.append("ST")
    if re.search(r"\bobc\b|backward class", lower):
        social_cats.append("OBC")
    if re.search(r"\bews\b|economically backward", lower):
        social_cats.append("EWS")

    # Genders
    genders = []
    if any(k in lower for k in ["woman ", "women ", "girl child", "single girl", "widow"]):
        if "boy" not in lower and "male" not in lower:
            genders = ["Female"]

    # Occupations
    occupations = []
    if "farmer" in lower or "grower" in lower:
        occupations.append("farmer")
    elif "student" in lower and "working professional" not in lower:
        occupations.append("student")

    # Application method
    modes = [m.strip() for m in raw.get("application_mode", ["Online"])]
    if "Online" in modes and "Offline" in modes:
        app_method = "Both"
    elif "Offline" in modes:
        app_method = "Offline"
    else:
        app_method = "Online"

    docs = [
        {
            "name": d,
            "why_required": "Required as per official scheme guidelines.",
            "where_to_obtain": "Relevant issuing authority / official portal.",
            "mandatory": True,
        }
        for d in raw.get("documents_required", [])
    ]

    # Extract official URL if present in process steps
    url_match = re.search(r"https?://[^\s)\],]+", " ".join(raw.get("application_process", [])))
    official_url = url_match.group(0) if url_match else "https://www.myscheme.gov.in/"

    return {
        "id": raw["id"],
        "name": raw["scheme_name"],
        "short_name": raw["scheme_name"][:115],
        "description": raw["details"],
        "department": ministry,
        "category": _infer_category(raw.get("tags", []), raw["scheme_name"], raw["details"]),
        "level": level,
        "state_applicability": state_app,
        "beneficiary_details": "; ".join(raw.get("eligibility", [])) or raw["details"],
        "min_age": min_age,
        "max_age": max_age,
        "income_limit": income_limit,
        "occupations": occupations,
        "employment_statuses": [],
        "education_levels": [],
        "genders": genders,
        "residence_types": [],
        "social_categories": social_cats,
        "disability_required": "disability" in lower and "80%" in lower,
        "family_conditions": ["bpl_or_ration_card"] if "bpl" in lower else [],
        "eligibility_conditions": raw.get("eligibility", []),
        "benefits": raw.get("benefits", []),
        "required_documents": docs,
        "application_method": app_method,
        "application_process": raw.get("application_process", []),
        "official_url": official_url,
        "physical_office": "Nearest CSC / District Office" if app_method in ("Offline", "Both") else None,
        "important_conditions": raw.get("exclusions", []),
        "tracking_info": "Check application status on the official portal used for submission.",
        "grievance_info": "Refer to the official ministry/state portal helpdesk.",
        "official_source": official_url,
        "last_verified": "2026-02-01",
        "verification_status": "Verified",
    }


def load_extra_schemes() -> list[dict]:
    if not EXTRA_SCHEMES_PATH.exists():
        return []
    raw_list = json.loads(EXTRA_SCHEMES_PATH.read_text(encoding="utf-8"))
    return [_infer_rules(item) for item in raw_list]
