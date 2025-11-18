from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Iterable, List

import pytest

from app.domain.models import ExecutionStatus
from app.services.pipeline import PipelineParameters, run_pipeline


def _make_idea(index: int) -> Dict[str, Any]:
    return {
        "title": f"Idea {index}",
        "hook": "Hook",
        "key_points": ["Point 1", "Point 2", "Point 3"],
        "cta": "CTA",
        "tags": [f"tag{idx}" for idx in range(12)],
        "thumbnail_prompt": "Prompt",
        "angle": "Angle",
        "novelty": 0.5,
        "feasibility": 0.8,
    }


@pytest.fixture
def temp_db(monkeypatch, tmp_path: Path) -> Path:
    from app.infrastructure import persistence

    db_path = tmp_path / "test.sqlite"
    monkeypatch.setattr(persistence, "DEFAULT_DB_PATH", db_path)
    persistence.SETTINGS.database_path = db_path
    return db_path


def test_run_pipeline_success(monkeypatch, tmp_path: Path, temp_db: Path):
    from app.services import pipeline as pipeline_module
    from app.infrastructure import persistence

    override_videos = [{"video_id": "vid1", "title": "Video 1"}]

    def fake_comments(video_ids: Iterable[str], max_per_video: int) -> List[Dict[str, Any]]:
        assert list(video_ids) == ["vid1"]
        return [{"video_id": "vid1", "text": "ten minute tutorial"}]

    def fake_signals(comments: List[Dict[str, Any]]) -> Dict[str, Any]:
        return {
            "pains": ["Pricing"],
            "hooks": ["10 minutes"],
            "top_formats": ["Tutorial"],
            "intents": ["How-to"],
            "objections": [],
        }

    def fake_generate(topic: str, videos: List[Dict[str, Any]], signals: Dict[str, Any]):
        return [_make_idea(idx) for idx in range(10)]

    def fake_export_markdown(brief) -> Path:
        path = tmp_path / "brief.md"
        path.write_text("brief", encoding="utf-8")
        return path

    def fake_export_csv(ideas) -> Path:
        path = tmp_path / "ideas.csv"
        path.write_text("ideas", encoding="utf-8")
        return path

    monkeypatch.setattr(pipeline_module, "youtube_fetch_comments", fake_comments)
    monkeypatch.setattr(pipeline_module, "comment_signal_extractor", fake_signals)
    monkeypatch.setattr(pipeline_module, "generate_ideas", fake_generate)
    monkeypatch.setattr(pipeline_module, "export_markdown", fake_export_markdown)
    monkeypatch.setattr(pipeline_module, "export_csv", fake_export_csv)

    params = PipelineParameters(
        topic="AI Agents",
        comments_per_video=1,
        export=True,
        videos_override=override_videos,
        selection_id=3,
    )
    result = run_pipeline(params)

    assert result.brief.topic == "AI Agents"
    assert result.markdown_path and result.markdown_path.exists()
    assert result.csv_path and result.csv_path.exists()

    execution = persistence.get_execution(result.execution_id)
    assert execution is not None
    assert execution.selection_id == 3
    assert execution.status == ExecutionStatus.completed
    assert execution.started_at is not None
    assert execution.finished_at is not None


def test_run_pipeline_failure_marks_execution(monkeypatch, temp_db: Path):
    from app.services import pipeline as pipeline_module
    from app.infrastructure import persistence

    override_videos = [{"video_id": "vid1", "title": "Video 1"}]

    def fake_comments(video_ids: Iterable[str], max_per_video: int):
        assert list(video_ids) == ["vid1"]
        return []

    def fake_signals(comments):
        return {"pains": [], "hooks": [], "top_formats": []}

    def fake_generate(topic: str, videos, signals):
        return [{"title": "bad"}]

    monkeypatch.setattr(pipeline_module, "youtube_fetch_comments", fake_comments)
    monkeypatch.setattr(pipeline_module, "comment_signal_extractor", fake_signals)
    monkeypatch.setattr(pipeline_module, "generate_ideas", fake_generate)

    params = PipelineParameters(topic="Failure case", export=False, videos_override=override_videos)

    with pytest.raises(RuntimeError):
        run_pipeline(params)

    execution = persistence.list_executions(limit=1)[0]
    assert execution.status == ExecutionStatus.failed
    assert execution.error is not None


def test_run_pipeline_requires_videos_override(temp_db: Path):
    from app.infrastructure import persistence

    params = PipelineParameters(topic="Manual only", export=False)
    with pytest.raises(ValueError):
        run_pipeline(params)

    execution = persistence.list_executions(limit=1)[0]
    assert execution.status == ExecutionStatus.failed


def test_run_pipeline_rejects_empty_override(temp_db: Path):
    from app.infrastructure import persistence

    params = PipelineParameters(topic="Manual only", export=False, videos_override=[])
    with pytest.raises(ValueError):
        run_pipeline(params)

    execution = persistence.list_executions(limit=1)[0]
    assert execution.status == ExecutionStatus.failed
