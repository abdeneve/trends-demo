from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.domain.models import AudienceSignals, Execution, ExecutionStatus, Idea


class RunExecutionRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=120)
    max_results: int = Field(default=5, ge=1, le=50)
    comments_per_video: int = Field(default=5, ge=1, le=50)
    export: bool = Field(default=True)


class BriefResponse(BaseModel):
    id: int
    topic: str
    generated_at: datetime
    seed_signals: AudienceSignals
    ideas: list[Idea]


class RunExecutionResponse(BaseModel):
    execution_id: int
    status: ExecutionStatus
    brief: BriefResponse
    markdown_path: Optional[str] = None
    csv_path: Optional[str] = None


class IdeaSummary(BaseModel):
    id: int
    brief_id: int
    title: str
    hook: str
    tags: list[str]
    novelty: float
    feasibility: float
    estimated_ctr: Optional[float] = None
    production_time_minutes: Optional[int] = None


class IdeaDetail(IdeaSummary):
    key_points: list[str]
    cta: str
    thumbnail_prompt: str
    angle: Optional[str] = None
    source_videos: Optional[list[str]] = None
    evidence: Optional[list[str]] = None


class ExecutionResponse(BaseModel):
    id: int
    topic: str
    status: ExecutionStatus
    created_at: datetime
    updated_at: datetime
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    error: Optional[str] = None

    @classmethod
    def from_domain(cls, execution: Execution) -> "ExecutionResponse":
        return cls(
            id=execution.id,
            topic=execution.topic,
            status=execution.status,
            created_at=execution.created_at,
            updated_at=execution.updated_at,
            started_at=execution.started_at,
            finished_at=execution.finished_at,
            error=execution.error,
        )
