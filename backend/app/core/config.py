from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = BASE_DIR / "backend"


class Settings(BaseModel):
    """Application settings sourced from environment variables."""

    database_path: Path = Field(
        default_factory=lambda: BACKEND_DIR / "db" / "trends.sqlite",
        description="Path to the SQLite database file.",
    )
    exports_dir: Path = Field(
        default_factory=lambda: BASE_DIR,
        description="Directory where CSV and markdown exports are stored.",
    )

    class Config:
        arbitrary_types_allowed = True

    @classmethod
    def from_env(cls) -> "Settings":
        database_path = Path(
            os.getenv("DATABASE_PATH", BACKEND_DIR / "db" / "trends.sqlite")
        )
        exports_dir = Path(os.getenv("EXPORTS_DIR", BASE_DIR))
        return cls(database_path=database_path, exports_dir=exports_dir)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return memoized application settings."""
    return Settings.from_env()
