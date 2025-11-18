from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from googleapiclient.errors import HttpError

from app.api.v1.schemas import (
    BriefResponse,
    CreateVideoSelectionRequest,
    ExecutionResponse,
    IdeaDetail,
    IdeaSummary,
    RunExecutionRequest,
    RunExecutionResponse,
    VideoSelectionResponse,
    VideoSelectionSummary,
    YouTubeVideoDTO,
)
from app.agents.tools import youtube_search_videos
from app.domain.models import ExecutionStatus
from app.infrastructure import persistence
from app.services.pipeline import PipelineParameters, run_pipeline

router = APIRouter()


def _to_brief_response(brief_id: int, brief) -> BriefResponse:
    return BriefResponse(
        id=brief_id,
        topic=brief.topic,
        generated_at=brief.generated_at,
        seed_signals=brief.seed_signals,
        ideas=list(brief.ideas),
    )


@router.get("/youtube/search", response_model=list[YouTubeVideoDTO])
def search_youtube(
    topic: str = Query(..., min_length=3, max_length=120),
    max_results: int = Query(default=12, ge=1, le=50),
    order: str = Query(default="relevance"),
    language: str | None = Query(default=None, min_length=2, max_length=10),
) -> list[YouTubeVideoDTO]:
    try:
        videos = youtube_search_videos(topic=topic, max_results=max_results, order=order, language=language)
    except HttpError as exc:
        status_code = getattr(getattr(exc, "resp", None), "status", 502) or 502
        message = "YouTube API error"
        raise HTTPException(status_code=status_code, detail=message) from exc
    return [YouTubeVideoDTO(**video) for video in videos]


@router.post(
    "/youtube/selections",
    response_model=VideoSelectionResponse,
    status_code=201,
)
def create_video_selection(payload: CreateVideoSelectionRequest) -> VideoSelectionResponse:
    selection = persistence.save_video_selection(
        topic=payload.topic,
        videos=[video.model_dump() for video in payload.videos],
        label=payload.label,
    )
    videos = [YouTubeVideoDTO(**video) for video in selection["videos"]]
    return VideoSelectionResponse(
        id=selection["id"],
        topic=selection["topic"],
        label=selection["label"],
        created_at=selection["created_at"],
        video_count=selection["video_count"],
        videos=videos,
    )


@router.get("/youtube/selections", response_model=list[VideoSelectionSummary])
def list_recent_selections(limit: int = Query(default=10, ge=1, le=50)) -> list[VideoSelectionSummary]:
    selections = persistence.list_video_selections(limit=limit)
    return [VideoSelectionSummary(**selection) for selection in selections]


@router.get("/youtube/selections/{selection_id}", response_model=VideoSelectionResponse)
def get_video_selection(selection_id: int) -> VideoSelectionResponse:
    selection = persistence.get_video_selection(selection_id)
    if selection is None:
        raise HTTPException(status_code=404, detail="Selection not found")
    videos = [YouTubeVideoDTO(**video) for video in selection["videos"]]
    return VideoSelectionResponse(
        id=selection["id"],
        topic=selection["topic"],
        label=selection["label"],
        created_at=selection["created_at"],
        video_count=selection["video_count"],
        videos=videos,
    )


@router.get("/ideas", response_model=list[IdeaSummary])
def list_ideas(
    brief_id: int | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> list[IdeaSummary]:
    ideas = persistence.list_ideas(brief_id=brief_id, limit=limit, offset=offset)
    return [IdeaSummary(**idea) for idea in ideas]


@router.get("/ideas/{idea_id}", response_model=IdeaDetail)
def get_idea(idea_id: int) -> IdeaDetail:
    idea = persistence.get_idea(idea_id)
    if idea is None:
        raise HTTPException(status_code=404, detail="Idea not found")
    return IdeaDetail(**idea)


@router.post("/executions", response_model=RunExecutionResponse, status_code=201)
def trigger_execution(payload: RunExecutionRequest) -> RunExecutionResponse:
    selection = persistence.get_video_selection(payload.selection_id)
    if selection is None:
        raise HTTPException(status_code=404, detail="Selection not found")
    videos_override = selection["videos"]
    if not videos_override:
        raise HTTPException(status_code=400, detail="Selection has no videos")

    params = PipelineParameters(
        topic=payload.topic,
        comments_per_video=payload.comments_per_video,
        export=payload.export,
        videos_override=videos_override,
        selection_id=payload.selection_id,
    )
    result = run_pipeline(params)
    execution = persistence.get_execution(result.execution_id)
    brief_response = _to_brief_response(result.brief_id, result.brief)

    return RunExecutionResponse(
        execution_id=result.execution_id,
        status=execution.status if execution else ExecutionStatus.completed,
        brief=brief_response,
        markdown_path=str(result.markdown_path) if result.markdown_path else None,
        csv_path=str(result.csv_path) if result.csv_path else None,
        selection_id=payload.selection_id,
    )


@router.get("/executions/{execution_id}", response_model=ExecutionResponse)
def get_execution_status(execution_id: int) -> ExecutionResponse:
    execution = persistence.get_execution(execution_id)
    if execution is None:
        raise HTTPException(status_code=404, detail="Execution not found")
    return ExecutionResponse.from_domain(execution)


@router.get("/executions", response_model=list[ExecutionResponse])
def list_recent_executions(limit: int = 20) -> list[ExecutionResponse]:
    executions = persistence.list_executions(limit=limit)
    return [ExecutionResponse.from_domain(item) for item in executions]
