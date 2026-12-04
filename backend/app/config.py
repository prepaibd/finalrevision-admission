"""Settings come from environment variables (.env in Docker). Nothing secret is ever in the code."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"    # "production" hides /docs and forbids dev login
    # async SQLAlchemy URL, e.g. postgresql+asyncpg://user:pass@db:5432/finalrevision
    database_url: str = "postgresql+asyncpg://finalrevision:finalrevision@localhost:5432/finalrevision"
    session_secret: str = ""            # keys the session-token hash; changing it signs everyone out
    google_client_id: str = ""          # OAuth client ID the site signs in with (public, not a secret)
    cookie_secure: bool = True          # Secure cookies; browsers still accept them on http://localhost
    session_days: int = 30
    auth_rate_per_minute: int = 60
    dev_login: bool = False             # email-only sign-in for local testing; ignored when environment=production
    content_path: str = "../content/qdata.json"
    log_level: str = "INFO"

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
