from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.agents.models import AudienceSignals, ContentBrief, Idea


class ExecutionStatus(str, Enum):
    """Lifecycle status for pipeline executions."""

    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class Execution(BaseModel):
    """Execution record stored in the database."""

    id: int = Field(ge=1)
    topic: str
    status: ExecutionStatus
    created_at: datetime
    updated_at: datetime
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    error: Optional[str] = None
    selection_id: Optional[int] = None


__all__ = [
    "AudienceSignals",
    "ContentBrief",
    "Idea",
    "Execution",
    "ExecutionStatus",
]
