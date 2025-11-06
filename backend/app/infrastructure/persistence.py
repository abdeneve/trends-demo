from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Optional, Sequence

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
    db_path: Optional[Path | str] = None,
) -> int:
    """Create a new execution row and return its ID."""
    now = datetime.utcnow().isoformat()
    with _connect(Path(db_path) if db_path else None) as connection:
        cursor = connection.execute(
            """
            INSERT INTO executions (topic, status, created_at, updated_at)
            VALUES (?, ?, ?, ?)
            """,
            (topic, status.value, now, now),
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
    )


def get_execution(execution_id: int, db_path: Optional[Path | str] = None) -> Optional[Execution]:
    """Retrieve a single execution record."""
    with _connect(Path(db_path) if db_path else None) as connection:
        row = connection.execute(
            """
            SELECT id, topic, status, created_at, started_at, finished_at, updated_at, error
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
            SELECT id, topic, status, created_at, started_at, finished_at, updated_at, error
            FROM executions
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [_row_to_execution(row) for row in rows]
