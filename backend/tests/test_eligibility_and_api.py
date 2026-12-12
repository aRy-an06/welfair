import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.seed import seed_schemes
from app.database.session import Base, get_db
from app.eligibility.engine import evaluate_scheme
from app.main import app
from app.models.scheme import Scheme
from app.schemas.eligibility import UserProfileInput


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_schemes(db)

    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client, db
    app.dependency_overrides.clear()
    db.close()


def test_health_and_schemes(client):
    test_client, _ = client
    root_health = test_client.get("/health")
    assert root_health.status_code == 200
    assert root_health.json()["database"] == "connected"
    assert root_health.json()["scheme_count"] == 81

    res = test_client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert data["scheme_count"] == 81

    schemes_res = test_client.get("/api/schemes")
    assert schemes_res.status_code == 200
    assert len(schemes_res.json()) == 81

    ka_res = test_client.get("/api/schemes?state=Karnataka&category=Education")
    assert ka_res.status_code == 200
    ids = {s["id"] for s in ka_res.json()}
    assert "KA_VIDYASIRI" in ids
    assert "CENTRAL_NSP_POST_MATRIC" in ids

    missing_res = test_client.get("/api/schemes/DOES_NOT_EXIST")
    assert missing_res.status_code == 404


def test_deterministic_eligibility_boundaries_and_missing_info(client):
    _, db = client
    sandhya = db.query(Scheme).filter(Scheme.id == "KA_SANDHYA_SURAKSHA").first()
    assert sandhya is not None

    # Exact age boundary (65) and exact income boundary (20000)
    eligible_profile = UserProfileInput(
        age=65,
        state="Karnataka",
        annual_income=20000,
        family_circumstances=["senior_citizen"],
    )
    res_ok = evaluate_scheme(eligible_profile, sandhya)
    assert res_ok.status == "Eligible based on available information"
    assert not res_ok.failed_conditions
    assert not res_ok.missing_information

    # Age 64 -> failed condition
    too_young = UserProfileInput(
        age=64,
        state="Karnataka",
        annual_income=15000,
        family_circumstances=["senior_citizen"],
    )
    res_young = evaluate_scheme(too_young, sandhya)
    assert res_young.status == "Not eligible based on available information"
    assert any("below minimum required age" in f for f in res_young.failed_conditions)

    # Income 20001 -> failed condition
    high_income = UserProfileInput(
        age=70,
        state="Karnataka",
        annual_income=20001,
        family_circumstances=["senior_citizen"],
    )
    res_income = evaluate_scheme(high_income, sandhya)
    assert res_income.status == "Not eligible based on available information"
    assert any("exceeds" in f for f in res_income.failed_conditions)

    # State restriction -> Maharashtra cannot get Karnataka scheme
    other_state = UserProfileInput(
        age=70,
        state="Maharashtra",
        annual_income=15000,
        family_circumstances=["senior_citizen"],
    )
    res_state = evaluate_scheme(other_state, sandhya)
    assert res_state.status == "Not eligible based on available information"
    assert any("State restriction" in f for f in res_state.failed_conditions)

    # Missing info must NEVER be treated as ineligibility
    partial_profile = UserProfileInput(state="Karnataka")
    res_partial = evaluate_scheme(partial_profile, sandhya)
    assert res_partial.status == "Potentially eligible"
    assert len(res_partial.missing_information) >= 2


def test_assistant_query_extraction_and_evaluation(client):
    test_client, _ = client
    res = test_client.post(
        "/api/assistant/query",
        json={
            "query": "I am a 45-year-old farmer from Karnataka with an annual family income of Rs. 1.5 lakh.",
            "language": "en",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["extracted_profile"]["age"] == 45
    assert body["extracted_profile"]["state"] == "Karnataka"
    assert body["extracted_profile"]["annual_income"] == 150000
    assert body["extracted_profile"]["occupation"] == "farmer"
    pm_kisan = next(r for r in body["results"] if r["scheme_id"] == "CENTRAL_PM_KISAN")
    assert pm_kisan["status"] == "Eligible based on available information"


def test_eligibility_first_independent_of_documents(client):
    test_client, _ = client
    # Profile-only evaluation with zero documents uploaded
    res = test_client.post(
        "/api/eligibility/evaluate",
        json={
            "age": 45,
            "state": "Karnataka",
            "annual_income": 150000,
            "occupation": "farmer",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["eligible_count"] >= 1
    pm_kisan = next(r for r in data["results"] if r["scheme_id"] == "CENTRAL_PM_KISAN")
    assert pm_kisan["status"] == "Eligible based on available information"
    # Required documents are returned for Stage 2 verification, without blocking Stage 1 eligibility
    assert len(pm_kisan["scheme"]["required_documents"]) >= 1
