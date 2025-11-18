PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS content_briefs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    generated_at TEXT NOT NULL,
    pains TEXT NOT NULL,
    hooks TEXT NOT NULL,
    top_formats TEXT NOT NULL,
    intents TEXT,
    objections TEXT
);

CREATE TABLE IF NOT EXISTS ideas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    brief_id INTEGER NOT NULL REFERENCES content_briefs(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    hook TEXT NOT NULL,
    key_points TEXT NOT NULL,
    cta TEXT NOT NULL,
    tags TEXT NOT NULL,
    thumbnail_prompt TEXT NOT NULL,
    angle TEXT,
    source_videos TEXT,
    evidence TEXT,
    novelty REAL NOT NULL,
    feasibility REAL NOT NULL,
    estimated_ctr REAL,
    production_time_minutes INTEGER
);

CREATE TABLE IF NOT EXISTS youtube_video_selections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    label TEXT,
    created_at TEXT NOT NULL,
    video_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS youtube_selection_videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    selection_id INTEGER NOT NULL REFERENCES youtube_video_selections(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    video_id TEXT NOT NULL,
    payload TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_selection_videos_order
ON youtube_selection_videos(selection_id, position);

CREATE TABLE IF NOT EXISTS executions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    started_at TEXT,
    finished_at TEXT,
    error TEXT,
    selection_id INTEGER REFERENCES youtube_video_selections(id)
);

