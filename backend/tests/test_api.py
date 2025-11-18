from __future__ import annotations

from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.domain.models import AudienceSignals, ContentBrief, Execution, ExecutionStatus, Idea
from app.main import create_app
from app.services.pipeline import PipelineResult


@pytest.fixture
def client():
    app = create_app()
    return TestClient(app)


def _make_brief_payload():
    signals = AudienceSignals(
        pains=["Pricing"],
        hooks=["Hook"],
        top_formats=["Format"],
        intents=["Intent"],
        objections=[],
    )
    ideas = [
        Idea(
            title=f"Idea {idx}",
            hook="Hook",
            key_points=["Point 1", "Point 2", "Point 3"],
            cta="CTA",
            tags=[f"tag{t}" for t in range(12)],
            thumbnail_prompt="Prompt",
            angle="Angle",
            novelty=0.5,
            feasibility=0.8,
        )
        for idx in range(10)
    ]
    return signals, ideas


def test_trigger_execution_returns_completed_result(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    signals, ideas = _make_brief_payload()
    brief = ContentBrief(
        topic="Topic",
        generated_at=datetime.utcnow(),
        seed_signals=signals,
        ideas=ideas,
    )
    pipeline_result = PipelineResult(
        execution_id=1,
        brief=brief,
        brief_id=42,
        markdown_path=Path("brief.md"),
        csv_path=Path("ideas.csv"),
    )
    execution = Execution(
        id=1,
        topic="Topic",
        status=ExecutionStatus.completed,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
        started_at=datetime.utcnow(),
        finished_at=datetime.utcnow(),
        error=None,
        selection_id=9,
    )

    def fake_run_pipeline(params):
        assert params.topic == "Topic"
        assert params.selection_id == 9
        assert params.videos_override and params.videos_override[0]["video_id"] == "vid"
        return pipeline_result

    monkeypatch.setattr(api_endpoints, "run_pipeline", fake_run_pipeline)
    monkeypatch.setattr(api_endpoints.persistence, "get_execution", lambda execution_id: execution)
    monkeypatch.setattr(api_endpoints.persistence, "list_executions", lambda limit=20: [execution])
    monkeypatch.setattr(
        api_endpoints.persistence,
        "get_video_selection",
        lambda selection_id: {
            "id": selection_id,
            "topic": "Topic",
            "label": None,
            "created_at": datetime.utcnow().isoformat(),
            "video_count": 1,
            "videos": [{"video_id": "vid", "title": "Video"}],
        },
    )

    response = client.post(
        "/api/v1/executions",
        json={
            "topic": "Topic",
            "max_results": 3,
            "comments_per_video": 2,
            "export": True,
            "selection_id": 9,
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["execution_id"] == 1
    assert data["status"] == ExecutionStatus.completed.value
    assert data["brief"]["id"] == 42
    assert data["markdown_path"] == "brief.md"
    assert data["csv_path"] == "ideas.csv"
    assert data["selection_id"] == 9

    list_response = client.get("/api/v1/executions")
    assert list_response.status_code == 200
    assert list_response.json()[0]["status"] == ExecutionStatus.completed.value


def test_get_execution_not_found(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    monkeypatch.setattr(api_endpoints.persistence, "get_execution", lambda execution_id: None)

    response = client.get("/api/v1/executions/999")
    assert response.status_code == 404
    assert response.json()["detail"] == "Execution not found"


def test_list_ideas_endpoint_returns_results(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    captured = {}

    def fake_list_ideas(*, brief_id, limit, offset):
        captured["args"] = (brief_id, limit, offset)
        return [
            {
                "id": 1,
                "brief_id": 7,
                "title": "Idea title",
                "hook": "Hook",
                "tags": ["tag1", "tag2"],
                "novelty": 0.7,
                "feasibility": 0.8,
                "estimated_ctr": 0.3,
                "production_time_minutes": 20,
            }
        ]

    monkeypatch.setattr(api_endpoints.persistence, "list_ideas", fake_list_ideas)

    response = client.get("/api/v1/ideas", params={"brief_id": 7, "limit": 5, "offset": 3})

    assert response.status_code == 200
    assert captured["args"] == (7, 5, 3)
    data = response.json()
    assert data == [
        {
            "id": 1,
            "brief_id": 7,
            "title": "Idea title",
            "hook": "Hook",
            "tags": ["tag1", "tag2"],
            "novelty": 0.7,
            "feasibility": 0.8,
            "estimated_ctr": 0.3,
            "production_time_minutes": 20,
        }
    ]


def test_list_ideas_endpoint_rejects_invalid_limit(client: TestClient):
    response = client.get("/api/v1/ideas", params={"limit": 0})
    assert response.status_code == 422


def test_get_idea_endpoint_returns_detail(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    payload = {
        "id": 10,
        "brief_id": 3,
        "title": "Idea detail",
        "hook": "Hook",
        "key_points": ["one", "two", "three"],
        "cta": "CTA",
        "tags": ["a", "b"],
        "thumbnail_prompt": "Prompt",
        "angle": "Angle",
        "source_videos": ["video-1"],
        "evidence": ["comment"],
        "novelty": 0.6,
        "feasibility": 0.9,
        "estimated_ctr": 0.4,
        "production_time_minutes": 18,
    }

    monkeypatch.setattr(api_endpoints.persistence, "get_idea", lambda idea_id: payload)

    response = client.get("/api/v1/ideas/10")
    assert response.status_code == 200
    assert response.json() == payload


def test_get_idea_endpoint_not_found(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    monkeypatch.setattr(api_endpoints.persistence, "get_idea", lambda idea_id: None)

    response = client.get("/api/v1/ideas/1234")
    assert response.status_code == 404
    assert response.json()["detail"] == "Idea not found"


def test_trigger_execution_with_selection(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    signals, ideas = _make_brief_payload()
    brief = ContentBrief(topic="Topic", generated_at=datetime.utcnow(), seed_signals=signals, ideas=ideas)
    pipeline_result = PipelineResult(
        execution_id=2,
        brief=brief,
        brief_id=101,
        markdown_path=None,
        csv_path=None,
        selection_id=9,
    )
    captured = {}

    monkeypatch.setattr(
        api_endpoints.persistence,
        "get_video_selection",
        lambda selection_id: {"id": selection_id, "videos": [{"video_id": "vid", "title": "Video"}]},
    )

    def fake_run_pipeline(params):
        captured["selection_id"] = params.selection_id
        captured["videos_override"] = params.videos_override
        return pipeline_result

    execution = Execution(
        id=2,
        topic="Topic",
        status=ExecutionStatus.completed,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
        started_at=datetime.utcnow(),
        finished_at=datetime.utcnow(),
        error=None,
        selection_id=9,
    )

    monkeypatch.setattr(api_endpoints, "run_pipeline", fake_run_pipeline)
    monkeypatch.setattr(api_endpoints.persistence, "get_execution", lambda execution_id: execution)

    response = client.post(
        "/api/v1/executions",
        json={"topic": "Topic", "selection_id": 9, "max_results": 5, "comments_per_video": 1, "export": False},
    )

    assert response.status_code == 201
    assert captured["selection_id"] == 9
    assert captured["videos_override"][0]["video_id"] == "vid"
    assert response.json()["selection_id"] == 9


def test_trigger_execution_returns_404_when_selection_missing(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    monkeypatch.setattr(api_endpoints.persistence, "get_video_selection", lambda selection_id: None)

    response = client.post(
        "/api/v1/executions",
        json={"topic": "Topic", "selection_id": 999},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Selection not found"


def test_trigger_execution_returns_400_when_selection_is_empty(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    monkeypatch.setattr(
        api_endpoints.persistence,
        "get_video_selection",
        lambda selection_id: {
            "id": selection_id,
            "topic": "Topic",
            "label": None,
            "created_at": datetime.utcnow().isoformat(),
            "video_count": 0,
            "videos": [],
        },
    )

    response = client.post(
        "/api/v1/executions",
        json={"topic": "Topic", "selection_id": 4},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Selection has no videos"


def test_trigger_execution_payload_without_selection_is_invalid(client: TestClient):
    response = client.post(
        "/api/v1/executions",
        json={"topic": "Topic"},
    )
    assert response.status_code == 422


def test_youtube_search_endpoint(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    captured = {}

    def fake_search(**kwargs):
        captured["kwargs"] = kwargs
        return [
            {
                "video_id": "abc",
                "title": "Test Video",
                "url": "https://youtube.com/watch?v=abc",
            }
        ]

    monkeypatch.setattr(api_endpoints, "youtube_search_videos", fake_search)

    response = client.get(
        "/api/v1/youtube/search",
        params={"topic": "ai", "max_results": 6, "order": "viewCount", "language": "es"},
    )

    assert response.status_code == 200
    assert captured["kwargs"]["order"] == "viewCount"
    data = response.json()
    assert data[0]["video_id"] == "abc"


def test_create_and_list_selections(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    created_payload = {
        "id": 5,
        "topic": "AI",
        "label": "Batch",
        "created_at": datetime.utcnow().isoformat(),
        "video_count": 1,
        "videos": [
            {
                "video_id": "abc",
                "title": "Video",
                "url": "https://youtube.com/watch?v=abc",
            }
        ],
    }

    monkeypatch.setattr(api_endpoints.persistence, "save_video_selection", lambda **kwargs: created_payload)
    monkeypatch.setattr(
        api_endpoints.persistence,
        "list_video_selections",
        lambda limit=10: [
            {key: created_payload[key] for key in ("id", "topic", "label", "created_at", "video_count")}
        ],
    )

    response = client.post(
        "/api/v1/youtube/selections",
        json={
            "topic": "AI",
            "label": "Batch",
            "videos": [
                {
                    "video_id": "abc",
                    "title": "Video",
                    "url": "https://youtube.com/watch?v=abc",
                }
            ],
        },
    )
    assert response.status_code == 201
    assert response.json()["id"] == 5

    list_response = client.get("/api/v1/youtube/selections", params={"limit": 5})
    assert list_response.status_code == 200
    assert list_response.json()[0]["video_count"] == 1


def test_get_selection_not_found(monkeypatch, client: TestClient):
    from app.api.v1 import endpoints as api_endpoints

    monkeypatch.setattr(api_endpoints.persistence, "get_video_selection", lambda selection_id: None)

    response = client.get("/api/v1/youtube/selections/999")
    assert response.status_code == 404
    assert response.json()["detail"] == "Selection not found"
