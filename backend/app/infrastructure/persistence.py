from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Mapping, Optional, Sequence

from app.core.config import BACKEND_DIR, get_settings
from app.domain.models import ContentBrief, Execution, ExecutionStatus, Idea

SETTINGS = get_settings()
DEFAULT_DB_PATH = SETTINGS.database_path
SCHEMA_PATH = BACKEND_DIR / "db" / "schema.sql"


def _ensure_directory(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def _apply_schema(connection: sqlite3.Connection) -> None:
    if SCHEMA_PATH.exists():
        schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
        connection.executescript(schema_sql)
    _ensure_column(
        connection,
        "executions",
        "selection_id",
        "ALTER TABLE executions ADD COLUMN selection_id INTEGER REFERENCES youtube_video_selections(id)",
    )


def _ensure_column(connection: sqlite3.Connection, table: str, column: str, ddl: str) -> None:
    existing = {
        row["name"]
        for row in connection.execute(f"PRAGMA table_info({table})")
    }
    if column not in existing:
        connection.execute(ddl)


@contextmanager
def _connect(db_path: Optional[Path] = None):
    path = Path(db_path) if db_path else DEFAULT_DB_PATH
    _ensure_directory(path)
    connection = sqlite3.connect(path)
    try:
        connection.execute("PRAGMA foreign_keys = ON;")
        connection.row_factory = sqlite3.Row
        _apply_schema(connection)
        yield connection
    finally:
        connection.close()


def _dump_list(value):
    return json.dumps(value, ensure_ascii=False) if value is not None else None


def _load_json(value):
    if value in (None, ""):
        return None
    return json.loads(value)


def _as_text(value: Any) -> Optional[str]:
    if value in (None, ""):
        return None
    return str(value)


def _as_int(value: Any) -> Optional[int]:
    if value in (None, ""):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _normalize_video_payload(video: Mapping[str, Any]) -> dict[str, Any]:
    if not isinstance(video, Mapping):
        raise TypeError("Each video payload must be a mapping")
    video_id = str(video.get("video_id", "")).strip()
    title = str(video.get("title", "")).strip()
    if not video_id or not title:
        raise ValueError("Each video must include video_id and title")

    published_at = video.get("published_at")
    if isinstance(published_at, datetime):
        published_value: Optional[str] = published_at.isoformat()
    else:
        published_value = _as_text(published_at)

    normalized = {
        "video_id": video_id,
        "title": title,
        "channel_id": _as_text(video.get("channel_id")),
        "channel_title": _as_text(video.get("channel_title")),
        "url": _as_text(video.get("url")) or f"https://www.youtube.com/watch?v={video_id}",
        "thumbnail_url": _as_text(video.get("thumbnail_url")),
        "description": _as_text(video.get("description")),
        "published_at": published_value,
        "duration_seconds": _as_int(video.get("duration_seconds")),
        "view_count": _as_int(video.get("view_count")),
        "lang": _as_text(video.get("lang")),
        "relevance_score": None,
    }

    try:
        relevance_raw = video.get("relevance_score", 0.0)
        normalized["relevance_score"] = float(relevance_raw) if relevance_raw is not None else None
    except (TypeError, ValueError):
        normalized["relevance_score"] = None

    return normalized


def _serialize_video_payload(data: Mapping[str, Any]) -> str:
    return json.dumps(dict(data), ensure_ascii=False)


def _deserialize_video_payload(value: str) -> dict[str, Any]:
    return json.loads(value)


def _row_to_selection_summary(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "topic": row["topic"],
        "label": row["label"],
        "created_at": row["created_at"],
        "video_count": int(row["video_count"]),
    }


def save_video_selection(
    topic: str,
    videos: Sequence[Mapping[str, Any]],
    *,
    label: Optional[str] = None,
    db_path: Optional[Path | str] = None,
) -> dict[str, Any]:
    """Persist a manual selection of YouTube videos and return its payload."""
    if not videos:
        raise ValueError("At least one video is required to create a selection")

    cleaned_topic = topic.strip()
    if not cleaned_topic:
        raise ValueError("topic is required")
    normalized_label = label.strip() if label else None
    normalized_videos = [_normalize_video_payload(video) for video in videos]
    created_at = datetime.utcnow().isoformat()

    with _connect(Path(db_path) if db_path else None) as connection:
        cursor = connection.execute(
            """
            INSERT INTO youtube_video_selections (topic, label, created_at, video_count)
            VALUES (?, ?, ?, ?)
            """,
            (cleaned_topic, normalized_label, created_at, len(normalized_videos)),
        )
        selection_id = int(cursor.lastrowid)

        rows = [
            (selection_id, index, video["video_id"], _serialize_video_payload(video))
            for index, video in enumerate(normalized_videos)
        ]
        connection.executemany(
            """
            INSERT INTO youtube_selection_videos (selection_id, position, video_id, payload)
            VALUES (?, ?, ?, ?)
            """,
            rows,
        )
        connection.commit()

    return {
        "id": selection_id,
        "topic": cleaned_topic,
        "label": normalized_label,
        "created_at": created_at,
        "video_count": len(normalized_videos),
        "videos": normalized_videos,
    }


def list_video_selections(
    *,
    limit: int = 10,
    db_path: Optional[Path | str] = None,
) -> list[dict[str, Any]]:
    """Return the most recent saved selections without expanding their videos."""
    limit = max(1, limit)
    with _connect(Path(db_path) if db_path else None) as connection:
        rows = connection.execute(
            """
            SELECT id, topic, label, created_at, video_count
            FROM youtube_video_selections
            ORDER BY datetime(created_at) DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [_row_to_selection_summary(row) for row in rows]


def get_video_selection(
    selection_id: int,
    db_path: Optional[Path | str] = None,
) -> Optional[dict[str, Any]]:
    """Return a saved selection with the full list of videos."""
    with _connect(Path(db_path) if db_path else None) as connection:
        header = connection.execute(
            """
            SELECT id, topic, label, created_at, video_count
            FROM youtube_video_selections
            WHERE id = ?
            """,
            (selection_id,),
        ).fetchone()
        if header is None:
            return None
        videos = connection.execute(
            """
            SELECT payload
            FROM youtube_selection_videos
            WHERE selection_id = ?
            ORDER BY position ASC
            """,
            (selection_id,),
        ).fetchall()
        payload = [_deserialize_video_payload(row["payload"]) for row in videos]
        summary = _row_to_selection_summary(header)
        summary["videos"] = payload
        summary["video_count"] = len(payload)
        return summary


def save_brief(brief: ContentBrief, db_path: Optional[Path | str] = None) -> int:
    """Persist a content brief record and return the generated ID."""
    with _connect(Path(db_path) if db_path else None) as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO content_briefs (topic, generated_at, pains, hooks, top_formats, intents, objections)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                brief.topic,
                brief.generated_at.isoformat(),
                _dump_list(brief.seed_signals.pains),
                _dump_list(brief.seed_signals.hooks),
                _dump_list(brief.seed_signals.top_formats),
                _dump_list(brief.seed_signals.intents),
                _dump_list(brief.seed_signals.objections),
            ),
        )
        brief_id = cursor.lastrowid
        connection.commit()
        return int(brief_id)


def save_ideas(
    ideas: Sequence[Idea | dict],
    brief_id: Optional[int] = None,
    db_path: Optional[Path | str] = None,
) -> None:
    """Persist ideas; can link to an existing brief if the ID is provided."""
    with _connect(Path(db_path) if db_path else None) as connection:
        if brief_id is None:
            result = connection.execute("SELECT id FROM content_briefs ORDER BY id DESC LIMIT 1").fetchone()
            if not result:
                raise RuntimeError("No content_briefs record found to attach ideas to")
            brief_id = int(result[0])
        _save_ideas_internal(connection, ideas, brief_id)
        connection.commit()


def _normalize_idea(idea: Idea | dict) -> Idea:
    if isinstance(idea, Idea):
        return idea
    if hasattr(idea, "model_dump"):
        return Idea(**idea.model_dump())
    return Idea(**idea)


def _save_ideas_internal(connection: sqlite3.Connection, ideas: Sequence[Idea | dict], brief_id: int) -> None:
    if not ideas:
        raise ValueError("At least one idea is required")

    rows = []
    for item in ideas:
        idea = _normalize_idea(item)
        rows.append(
            (
                brief_id,
                idea.title,
                idea.hook,
                _dump_list(idea.key_points),
                idea.cta,
                _dump_list(idea.tags),
                idea.thumbnail_prompt,
                idea.angle,
                _dump_list(idea.source_videos),
                _dump_list(idea.evidence),
                idea.novelty,
                idea.feasibility,
                idea.estimated_ctr,
                idea.production_time_minutes,
            )
        )

    connection.executemany(
        """
        INSERT INTO ideas (
            brief_id, title, hook, key_points, cta, tags, thumbnail_prompt, angle,
            source_videos, evidence, novelty, feasibility, estimated_ctr, production_time_minutes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        rows,
    )


def _row_to_idea_dict(row: sqlite3.Row) -> dict[str, Any]:
    key_points = _load_json(row["key_points"]) or []
    tags = _load_json(row["tags"]) or []
    source_videos = _load_json(row["source_videos"])
    evidence = _load_json(row["evidence"])

    return {
        "id": int(row["id"]),
        "brief_id": int(row["brief_id"]),
        "title": row["title"],
        "hook": row["hook"],
        "key_points": key_points,
        "cta": row["cta"],
        "tags": tags,
        "thumbnail_prompt": row["thumbnail_prompt"],
        "angle": row["angle"],
        "source_videos": source_videos,
        "evidence": evidence,
        "novelty": float(row["novelty"]) if row["novelty"] is not None else None,
        "feasibility": float(row["feasibility"]) if row["feasibility"] is not None else None,
        "estimated_ctr": float(row["estimated_ctr"]) if row["estimated_ctr"] is not None else None,
        "production_time_minutes": (
            int(row["production_time_minutes"]) if row["production_time_minutes"] is not None else None
        ),
    }


def list_ideas(
    *,
    brief_id: Optional[int],
    limit: int,
    offset: int,
    db_path: Optional[Path | str] = None,
) -> Sequence[dict[str, Any]]:
    """Return paginated ideas optionally filtered by brief."""
    with _connect(Path(db_path) if db_path else None) as connection:
        query = """
            SELECT id, brief_id, title, hook, key_points, cta, tags, thumbnail_prompt, angle,
                   source_videos, evidence, novelty, feasibility, estimated_ctr, production_time_minutes
            FROM ideas
        """
        params: list[Any] = []
        if brief_id is not None:
            query += " WHERE brief_id = ?"
            params.append(brief_id)
        query += " ORDER BY id DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        rows = connection.execute(query, params).fetchall()
        return [_row_to_idea_dict(row) for row in rows]


def get_idea(idea_id: int, db_path: Optional[Path | str] = None) -> Optional[dict[str, Any]]:
    """Retrieve a single idea by ID."""
    with _connect(Path(db_path) if db_path else None) as connection:
        row = connection.execute(
            """
            SELECT id, brief_id, title, hook, key_points, cta, tags, thumbnail_prompt, angle,
                   source_videos, evidence, novelty, feasibility, estimated_ctr, production_time_minutes
            FROM ideas
            WHERE id = ?
            """,
            (idea_id,),
        ).fetchone()
        if row is None:
            return None
        return _row_to_idea_dict(row)


def create_execution(
    topic: str,
    status: ExecutionStatus = ExecutionStatus.pending,
    *,
    selection_id: Optional[int] = None,
    db_path: Optional[Path | str] = None,
) -> int:
    """Create a new execution row and return its ID."""
    now = datetime.utcnow().isoformat()
    with _connect(Path(db_path) if db_path else None) as connection:
        cursor = connection.execute(
            """
            INSERT INTO executions (topic, status, created_at, updated_at, selection_id)
            VALUES (?, ?, ?, ?, ?)
            """,
            (topic, status.value, now, now, selection_id),
        )
        connection.commit()
        return int(cursor.lastrowid)


def update_execution_status(
    execution_id: int,
    status: ExecutionStatus,
    *,
    error: Optional[str] = None,
    mark_started: bool = False,
    mark_finished: bool = False,
    db_path: Optional[Path | str] = None,
) -> None:
    """Update execution status and optional timestamps."""
    now = datetime.utcnow().isoformat()
    fields: list[str] = ["status = ?", "updated_at = ?"]
    values: list[object] = [status.value, now]
    if mark_started:
        fields.append("started_at = ?")
        values.append(now)
    if mark_finished:
        fields.append("finished_at = ?")
        values.append(now)
    if error is not None:
        fields.append("error = ?")
        values.append(error)

    values.append(execution_id)

    with _connect(Path(db_path) if db_path else None) as connection:
        connection.execute(
            f"UPDATE executions SET {', '.join(fields)} WHERE id = ?",
            values,
        )
        connection.commit()


def _parse_timestamp(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    return datetime.fromisoformat(value)


def _row_to_execution(row: sqlite3.Row) -> Execution:
    return Execution(
        id=int(row["id"]),
        topic=row["topic"],
        status=ExecutionStatus(row["status"]),
        created_at=_parse_timestamp(row["created_at"]),
        started_at=_parse_timestamp(row["started_at"]),
        finished_at=_parse_timestamp(row["finished_at"]),
        error=row["error"],
        updated_at=_parse_timestamp(row["updated_at"]),
        selection_id=_as_int(row["selection_id"]),
    )


def get_execution(execution_id: int, db_path: Optional[Path | str] = None) -> Optional[Execution]:
    """Retrieve a single execution record."""
    with _connect(Path(db_path) if db_path else None) as connection:
        row = connection.execute(
            """
            SELECT id, topic, status, created_at, started_at, finished_at, updated_at, error, selection_id
            FROM executions
            WHERE id = ?
            """,
            (execution_id,),
        ).fetchone()
        if row is None:
            return None
        return _row_to_execution(row)


def list_executions(
    *,
    limit: int = 20,
    db_path: Optional[Path | str] = None,
) -> Sequence[Execution]:
    """Return a descending list of recent executions."""
    with _connect(Path(db_path) if db_path else None) as connection:
        rows = connection.execute(
            """
            SELECT id, topic, status, created_at, started_at, finished_at, updated_at, error, selection_id
            FROM executions
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [_row_to_execution(row) for row in rows]
