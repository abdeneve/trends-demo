from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from app.api.v1.schemas import (
    BriefResponse,
    ExecutionResponse,
    IdeaDetail,
    IdeaSummary,
    RunExecutionRequest,
    RunExecutionResponse,
)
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
    params = PipelineParameters(
        topic=payload.topic,
        max_results=payload.max_results,
        comments_per_video=payload.comments_per_video,
        export=payload.export,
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
