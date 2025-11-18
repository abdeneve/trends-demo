from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from app.infrastructure import persistence


def _video_payload(idx: int) -> dict:
    return {
        "video_id": f"vid-{idx}",
        "title": f"Video {idx}",
        "channel_id": f"channel-{idx}",
        "channel_title": f"Channel {idx}",
        "thumbnail_url": f"https://img.youtube.com/vi/vid-{idx}/hqdefault.jpg",
        "description": f"Description {idx}",
        "url": f"https://www.youtube.com/watch?v=vid-{idx}",
        "published_at": datetime(2024, 1, 1, tzinfo=timezone.utc),
        "duration_seconds": 180 + idx,
        "view_count": 1000 + idx,
        "lang": "es",
        "relevance_score": 0.9 - idx * 0.1,
    }


def test_save_and_get_video_selection_roundtrip(tmp_path):
    db_path = Path(tmp_path) / "selections.sqlite"
    videos = [_video_payload(1), _video_payload(2)]

    saved = persistence.save_video_selection(
        topic="AI Agents",
        videos=videos,
        label="Batch A",
        db_path=db_path,
    )

    assert saved["id"] > 0
    assert saved["video_count"] == 2
    assert saved["label"] == "Batch A"
    assert saved["videos"][0]["video_id"] == "vid-1"
    assert saved["videos"][0]["url"].endswith("vid-1")
    assert saved["videos"][0]["duration_seconds"] == 181

    fetched = persistence.get_video_selection(saved["id"], db_path=db_path)
    assert fetched is not None
    assert fetched["topic"] == "AI Agents"
    assert fetched["video_count"] == 2
    assert fetched["videos"][1]["video_id"] == "vid-2"
    assert fetched["videos"][1]["thumbnail_url"].startswith("https://img.youtube.com")


def test_list_video_selections_returns_most_recent(tmp_path):
    db_path = Path(tmp_path) / "selections.sqlite"
    first = persistence.save_video_selection("Topic One", [_video_payload(1)], db_path=db_path)
    second = persistence.save_video_selection("Topic Two", [_video_payload(2)], db_path=db_path)

    summaries = persistence.list_video_selections(limit=1, db_path=db_path)
    assert len(summaries) == 1
    assert summaries[0]["id"] == second["id"]

    summaries = persistence.list_video_selections(limit=5, db_path=db_path)
    assert {item["id"] for item in summaries} == {first["id"], second["id"]}


def test_get_video_selection_preserves_order(tmp_path):
    db_path = Path(tmp_path) / "selections.sqlite"
    videos = [_video_payload(idx) for idx in (3, 1, 2)]

    saved = persistence.save_video_selection(
        topic="Ordering",
        videos=videos,
        db_path=db_path,
    )

    fetched = persistence.get_video_selection(saved["id"], db_path=db_path)
    assert fetched is not None
    assert [video["video_id"] for video in fetched["videos"]] == [video["video_id"] for video in videos]
