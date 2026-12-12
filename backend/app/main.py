from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.routes import router
from app.config import settings
from app.database.seed import seed_schemes
from app.database.session import Base, SessionLocal, engine, get_db
from app.models.scheme import Scheme


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_schemes(db)
    finally:
        db.close()
    yield


is_prod = settings.app_env.lower() == "production"

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Deterministic welfare scheme discovery and application readiness API.",
    debug=False,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, _exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


@app.get("/health", tags=["health"])
def root_health_check(db: Session = Depends(get_db)):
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


app.include_router(router)
