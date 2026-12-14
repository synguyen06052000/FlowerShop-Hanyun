from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    database_url: str
    test_database_url: str
    session_secret: str
    frontend_url: str = "http://localhost:5173"
    session_cookie_secure: bool = False
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "no-reply@flowershop.local"
    google_client_id: str = ""
    google_client_secret: str = ""
    api_base_url: str = "http://localhost:8000"
    scheduler_enabled: bool = True
    media_dir: Path = ENV_FILE.parent / "media"

    @field_validator("media_dir", mode="before")
    @classmethod
    def _resolve_media_dir(cls, value: object) -> Path:
        # Để trống mà thành Path(".") thì /media sẽ phát cả file .env.
        text = str(value).strip()
        return ENV_FILE.parent / (text or "media")


@lru_cache
def get_settings() -> Settings:
    return Settings()
