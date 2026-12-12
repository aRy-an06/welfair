from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "WelFair API"
    app_env: str = "development"
    database_url: str = "sqlite:///./welfair.db"
    allowed_origins: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    optional_llm_base_url: str = ""
    optional_llm_api_key: str = ""
    optional_llm_model: str = ""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.app_env.lower() == "production" and self.database_url.startswith("sqlite"):
            raise ValueError(
                "Production environment requires a PostgreSQL DATABASE_URL (SQLite is only permitted in development)."
            )
        return self

    @property
    def effective_database_url(self) -> str:
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        raw = self.allowed_origins.strip() or self.cors_origins
        return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


settings = Settings()
