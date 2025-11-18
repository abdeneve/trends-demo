from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Optional

from app.agents.models import AudienceSignals, ContentBrief, Idea
from app.agents.prompts import generate_ideas
from app.agents.tools import (
    comment_signal_extractor,
    export_csv,
    export_markdown,
    idea_ranker,
    youtube_fetch_comments,
)
from app.domain.models import ExecutionStatus
from app.infrastructure import persistence


@dataclass(slots=True)
class PipelineParameters:
    topic: str
    comments_per_video: int = 5
    export: bool = True
    videos_override: Optional[list[dict]] = None
    selection_id: Optional[int] = None


@dataclass(slots=True)
class PipelineResult:
    execution_id: int
    brief: ContentBrief
    brief_id: int
    markdown_path: Optional[Path]
    csv_path: Optional[Path]
    selection_id: Optional[int] = None


def _persist_results(brief: ContentBrief, ideas: list[Idea]) -> int:
    brief_id = persistence.save_brief(brief)
    persistence.save_ideas(ideas, brief_id=brief_id)
    return brief_id


def run_pipeline(params: PipelineParameters, execution_id: Optional[int] = None) -> PipelineResult:
    """Execute the trends pipeline and persist outputs."""
    execution_id = execution_id or persistence.create_execution(
        params.topic,
        ExecutionStatus.pending,
        selection_id=params.selection_id,
    )
    persistence.update_execution_status(execution_id, ExecutionStatus.running, mark_started=True)

    try:
        if params.videos_override is None:
            raise ValueError("videos_override is required when running the pipeline")
        videos = list(params.videos_override)
        if not videos:
            raise ValueError("videos_override must include at least one video")
        video_ids = [video["video_id"] for video in videos]

        comments = youtube_fetch_comments(video_ids, max_per_video=params.comments_per_video)
        signals_dict = comment_signal_extractor(comments)
        signals = AudienceSignals(**signals_dict)

        ideas_raw = generate_ideas(topic=params.topic, videos=videos, signals=signals.model_dump())
        validated: list[Idea] = []
        for item in ideas_raw:
            try:
                validated.append(Idea(**item))
            except Exception:
                continue
            if len(validated) == 10:
                break

        if len(validated) < 10:
            raise RuntimeError("Expected to receive 10 valid ideas from generator")

        ranked_dicts = idea_ranker([idea.model_dump() for idea in validated])
        ranked_ideas = [Idea(**payload) for payload in ranked_dicts][:10]

        brief = ContentBrief(
            topic=params.topic,
            generated_at=datetime.utcnow(),
            seed_signals=signals,
            ideas=ranked_ideas,
        )

        brief_id = _persist_results(brief, ranked_ideas)

        markdown_path = csv_path = None
        if params.export:
            markdown_path = export_markdown(brief)
            csv_path = export_csv(ranked_ideas)

        persistence.update_execution_status(execution_id, ExecutionStatus.completed, mark_finished=True)
        return PipelineResult(
            execution_id=execution_id,
            brief=brief,
            brief_id=brief_id,
            markdown_path=Path(markdown_path) if markdown_path else None,
            csv_path=Path(csv_path) if csv_path else None,
            selection_id=params.selection_id,
        )
    except Exception as exc:
        persistence.update_execution_status(
            execution_id,
            ExecutionStatus.failed,
            error=str(exc),
            mark_finished=True,
        )
        raise
