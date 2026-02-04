from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional


class Settings(BaseSettings):
    app_name: str = "Claude Code Web Dashboard"
    debug: bool = False

    # Database (localhost for host execution)
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/claude_web"

    # Authentication
    auth_password: str = "changeme"  # Change this in production!
    secret_key: str = "your-secret-key-change-in-production"
    token_expire_days: int = 7

    # Projects base directory
    projects_base_dir: str = "/Volumes/shoney_SSD/dev"

    # Claude CLI settings
    claude_default_model: str = "sonnet"
    claude_allowed_tools: str = "all"  # comma-separated or "all"

    # CORS
    cors_origins: list[str] = ["http://localhost", "http://localhost:3000", "http://localhost:8080"]

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
