from __future__ import annotations

from datetime import datetime
from pathlib import Path

from app.domain.models import AudienceSignals, ContentBrief, Idea
from app.infrastructure import persistence


def _make_signals() -> AudienceSignals:
    return AudienceSignals(
        pains=["Pain"],
        hooks=["Hook"],
        top_formats=["Format"],
        intents=["Intent"],
        objections=["Objection"],
    )


def _make_idea(idx: int) -> Idea:
    return Idea(
        title=f"Idea {idx}",
        hook=f"Hook {idx}",
        key_points=[f"Point {idx}-{n}" for n in range(3)],
        cta=f"CTA {idx}",
        tags=[f"tag{idx}-{n}" for n in range(8)],
        thumbnail_prompt=f"Prompt {idx}",
        angle=f"Angle {idx}",
        source_videos=[f"video-{idx}"],
        evidence=[f"evidence-{idx}"],
        novelty=0.6,
        feasibility=0.8,
        estimated_ctr=0.3,
        production_time_minutes=15 + idx,
    )


def _make_brief(signals: AudienceSignals, idx: int = 0) -> ContentBrief:
    ideas = [_make_idea(idx * 10 + n) for n in range(10)]
    return ContentBrief(
        topic=f"Topic {idx}",
        generated_at=datetime.utcnow(),
        seed_signals=signals,
        ideas=ideas,
    )


def test_list_ideas_filters_and_paginates(tmp_path):
    db_path = Path(tmp_path) / "ideas.sqlite"
    signals = _make_signals()

    brief_id = persistence.save_brief(_make_brief(signals, idx=1), db_path=db_path)
    primary_ideas = [_make_idea(n) for n in range(3)]
    persistence.save_ideas(primary_ideas, brief_id=brief_id, db_path=db_path)

    other_brief_id = persistence.save_brief(_make_brief(signals, idx=2), db_path=db_path)
    persistence.save_ideas([_make_idea(99)], brief_id=other_brief_id, db_path=db_path)

    rows = list(persistence.list_ideas(brief_id=brief_id, limit=2, offset=0, db_path=db_path))

    assert len(rows) == 2
    assert all(row["brief_id"] == brief_id for row in rows)
    assert rows[0]["title"] == "Idea 2"
    assert rows[0]["tags"] == [f"tag2-{n}" for n in range(8)]
    assert rows[0]["key_points"] == [f"Point 2-{n}" for n in range(3)]
    assert rows[0]["source_videos"] == ["video-2"]


def test_get_idea_returns_full_payload(tmp_path):
    db_path = Path(tmp_path) / "ideas.sqlite"
    signals = _make_signals()

    brief_id = persistence.save_brief(_make_brief(signals, idx=3), db_path=db_path)
    persistence.save_ideas([_make_idea(7)], brief_id=brief_id, db_path=db_path)

    saved = persistence.list_ideas(brief_id=None, limit=1, offset=0, db_path=db_path)[0]
    idea = persistence.get_idea(saved["id"], db_path=db_path)

    assert idea is not None
    assert idea["id"] == saved["id"]
    assert idea["key_points"] == [f"Point 7-{n}" for n in range(3)]
    assert idea["source_videos"] == ["video-7"]
    assert idea["evidence"] == ["evidence-7"]
    assert idea["production_time_minutes"] == 22


def test_get_idea_returns_none_when_missing(tmp_path):
    db_path = Path(tmp_path) / "ideas.sqlite"
    assert persistence.get_idea(999, db_path=db_path) is None
