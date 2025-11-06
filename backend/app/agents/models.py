from __future__ import annotations

from datetime import datetime
from typing import List, Optional, Literal

from pydantic import BaseModel, Field, HttpUrl, NonNegativeInt, conlist, field_validator


class YouTubeVideo(BaseModel):
    """Video returned by the YouTube Data API."""

    video_id: str
    title: str = Field(max_length=200)
    channel_id: Optional[str] = None
    channel_title: Optional[str] = None
    url: Optional[HttpUrl] = None
    view_count: Optional[NonNegativeInt] = None
    published_at: Optional[datetime] = None
    lang: Optional[str] = Field(default=None, description="Detected or declared language")
    relevance_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class YouTubeComment(BaseModel):
    """Single YouTube comment aggregated per video."""

    comment_id: Optional[str] = None
    video_id: str
    author: Optional[str] = None
    text: str
    like_count: Optional[NonNegativeInt] = 0
    reply_count: Optional[NonNegativeInt] = 0
    published_at: Optional[datetime] = None
    sentiment: Optional[Literal["positive", "neutral", "negative"]] = None
    intent: Optional[str] = Field(default=None, description="Inferred intent (doubt, purchase, objection, etc.)")


class AudienceSignals(BaseModel):
    """Aggregated signals used to guide idea generation."""

    pains: List[str]
    hooks: List[str]
    top_formats: List[str]
    intents: Optional[List[str]] = None
    objections: Optional[List[str]] = None


class Idea(BaseModel):
    """Atomic publishable idea with supporting metadata."""

    title: str = Field(max_length=60)
    hook: str
    key_points: List[str] = Field(min_items=3, max_items=5)
    cta: str
    tags: List[str] = Field(min_items=8, max_items=18)
    thumbnail_prompt: str
    angle: Optional[str] = None
    source_videos: Optional[List[str]] = Field(
        default=None, description="YouTube video IDs used as references"
    )
    evidence: Optional[List[str]] = Field(
        default=None, description="Pieces of feedback that motivated the idea"
    )
    novelty: float = Field(ge=0.0, le=1.0)
    feasibility: float = Field(ge=0.0, le=1.0)
    estimated_ctr: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    production_time_minutes: Optional[NonNegativeInt] = 10

    @field_validator("title", mode="before")
    @classmethod
    def _truncate_title(cls, value: str) -> str:
        """Trim over-long titles while preserving intent and respecting limits."""
        if not isinstance(value, str):
            return value
        cleaned = value.strip()
        max_length = 60
        if len(cleaned) <= max_length:
            return cleaned
        suffix = "..."
        base = cleaned[: max_length - len(suffix)].rstrip()
        if not base:
            base = cleaned[: max_length - len(suffix)]
        return f"{base}{suffix}"


class ContentBrief(BaseModel):
    """Final brief stored in SQLite and exported."""

    topic: str
    generated_at: datetime
    seed_signals: AudienceSignals
    ideas: conlist(Idea, min_length=10, max_length=10)
