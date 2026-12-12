from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.eligibility.engine import evaluate_all_schemes
from app.models.scheme import Scheme
from app.schemas.eligibility import (
    AssistantQueryRequest,
    AssistantQueryResponse,
    EligibilityEvaluationResponse,
    UserProfileInput,
)
from app.schemas.scheme import SchemeOut
from app.services.nlp_extractor import (
    build_assistant_summary,
    extract_profile_from_query,
    suggest_missing_questions,
)
from app.services.translator import translate_texts

router = APIRouter(prefix="/api", tags=["welfair"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        scheme_count = db.query(Scheme).count()
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {
        "status": "ok",
        "service": "WelFair API",
        "database": "connected",
        "scheme_count": scheme_count,
    }


@router.get("/schemes", response_model=list[SchemeOut])
def list_schemes(
    category: str | None = Query(default=None),
    level: str | None = Query(default=None),
    state: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    schemes = db.query(Scheme).order_by(Scheme.name).all()
    filtered = []
    q_norm = (q or "").strip().lower()
    cat_norm = (category or "").strip().lower()
    lvl_norm = (level or "").strip().lower()
    state_norm = (state or "").strip().lower()

    for s in schemes:
        if cat_norm and cat_norm != "all" and s.category.lower() != cat_norm:
            continue
        if lvl_norm and lvl_norm != "all" and s.level.lower() != lvl_norm:
            continue
        if state_norm and state_norm != "all":
            applicable = [st.lower() for st in (s.state_applicability or [])]
            if "all india" not in applicable and state_norm not in applicable:
                continue
        if q_norm:
            haystack = " ".join(
                [
                    s.name,
                    s.short_name,
                    s.description,
                    s.category,
                    s.department,
                    " ".join(s.benefits or []),
                ]
            ).lower()
            if q_norm not in haystack:
                continue
        filtered.append(s)

    return filtered


@router.get("/schemes/{scheme_id}", response_model=SchemeOut)
def get_scheme(scheme_id: str, db: Session = Depends(get_db)):
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found")
    return scheme


@router.post("/eligibility/evaluate", response_model=EligibilityEvaluationResponse)
def evaluate_eligibility(profile: UserProfileInput, db: Session = Depends(get_db)):
    schemes = db.query(Scheme).all()
    results = evaluate_all_schemes(profile, schemes)
    eligible_count = sum(1 for r in results if r.status == "Eligible based on available information")
    potentially_count = sum(1 for r in results if r.status == "Potentially eligible")
    return EligibilityEvaluationResponse(
        total_evaluated=len(results),
        eligible_count=eligible_count,
        potentially_eligible_count=potentially_count,
        results=results,
    )


class TranslateRequest(BaseModel):
    texts: list[str] = Field(..., max_length=200)
    target_lang: str = Field(..., min_length=2, max_length=10)
    source_lang: str = "auto"


@router.post("/translate")
async def translate_endpoint(payload: TranslateRequest):
    translations = await translate_texts(
        texts=payload.texts,
        target_lang=payload.target_lang,
        source_lang=payload.source_lang,
    )
    return {"target_lang": payload.target_lang, "translations": translations}


@router.post("/assistant/query", response_model=AssistantQueryResponse)
async def assistant_query(payload: AssistantQueryRequest, db: Session = Depends(get_db)):
    query_for_extraction = payload.query
    if payload.language != "en" or any(ord(ch) > 127 for ch in payload.query):
        trans_map = await translate_texts([payload.query], target_lang="en", source_lang="auto")
        query_for_extraction = trans_map.get(payload.query, payload.query)

    extracted = extract_profile_from_query(query_for_extraction, payload.profile)
    schemes = db.query(Scheme).all()
    results = evaluate_all_schemes(extracted, schemes)
    missing_questions = suggest_missing_questions(extracted)
    summary, used_llm = await build_assistant_summary(
        query=payload.query,
        profile=extracted,
        results=results,
        language=payload.language,
    )
    if payload.language != "en":
        to_translate = [summary] + missing_questions
        tr_map = await translate_texts(to_translate, target_lang=payload.language, source_lang="en")
        summary = tr_map.get(summary, summary)
        missing_questions = [tr_map.get(q, q) for q in missing_questions]

    return AssistantQueryResponse(
        extracted_profile=extracted,
        missing_questions=missing_questions,
        summary=summary,
        used_llm=used_llm,
        disclaimer="Eligibility statuses are computed deterministically from verified scheme rules. Always confirm final details on the official government portal.",
        results=results,
    )
