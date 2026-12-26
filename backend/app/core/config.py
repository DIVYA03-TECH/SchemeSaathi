from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = Field(
        default="India Schemes & Internships Intelligence Portal API"
    )
    app_version: str = Field(default="0.1.0")
    environment: str = Field(default="development")
    debug: bool = Field(default=False)

    host: str = Field(default="127.0.0.1")
    port: int = Field(default=8000)

    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
    )
    cors_origin_regex: str = Field(
        default=r"^https://[a-zA-Z0-9-]+\.asia-east1\.run\.app$|^https://[a-zA-Z0-9-]+\.run\.app$"
    )

    database_url: str = Field(default="")
    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="gemini-4-hydrogen")
    gemini_embedding_model: str = Field(default="gemini-embedding-2")
    embedding_dimension: int = Field(default=768)
    admin_api_key: str = Field(default="")

    extraction_rate_limit_seconds: float = Field(default=2.0)
    extraction_max_retries: int = Field(default=3)
    extraction_max_pdf_bytes: int = Field(default=15 * 1024 * 1024)
    sync_scheduler_enabled: bool = Field(default=True)
    sync_check_interval_seconds: int = Field(default=300)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
