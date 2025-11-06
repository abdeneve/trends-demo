# Trends Demo – Multi-Agent YouTube Trends Platform

This demo showcases a multi-agent pipeline that starts from a user-provided topic and finishes with a publishable content brief containing 10 YouTube video ideas. Each idea includes a title, hook, key points, CTA, tags, and a thumbnail prompt. Results are persisted in SQLite and exposed through a FastAPI backend plus a Vite/React dashboard.

## Project Layout

```
trends-demo/
  backend/
    app/
    config/
    db/
    tests/
    pyproject.toml
    uv.lock
  frontend/
    package.json
    src/
  run.py
  README.md
```

See `doc/doc_pipeline_multi_agente_you_tube_trends.md` for the original architecture notes and `doc/doc_migrar_para_backend_frontend.md` for the migration design.

## Backend Setup

- Python 3.12
- [uv](https://github.com/astral-sh/uv) for dependency management
- A valid YouTube Data API v3 key (`YOUTUBE_API_KEY`) stored in an `.env` file under `backend/config/`

Install dependencies and start the FastAPI server from the backend workspace:

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

The API exposes:

- `POST /api/v1/executions` — lanza el pipeline para un tema concreto.
- `GET /api/v1/executions` — devuelve el historial de ejecuciones.
- `GET /api/v1/executions/{id}` — consulta el estado puntual de una ejecución.

Generated briefs, ideas, and execution metadata live in `backend/db/trends.sqlite`. 

The pipeline will:

1. Search YouTube for relevant videos (`VideoHunterAgent`).
2. Fetch and analyze comments to extract audience signals (`CommentAnalyzerAgent`).
3. Generate, rank, and persist 10 actionable ideas (`TrendInsightAgent`).

## Frontend

- Node.js 18+
- pnpm, npm o yarn (elige tu preferido)

Install dependencies and run the dashboard (Vite + React):

```bash
cd frontend
npm install
npm run dev
```

Configure `frontend/.env` with the `VITE_API_URL` pointing to the backend (see `frontend/.env.example`).

## Development & Testing

Backend helpers:

```bash
cd backend
uv run ruff check .
uv run mypy .
uv run pytest
```

Frontend helpers:

```bash
cd frontend
npm run build
```

This repository was generated to support a live demo; contributions and refinements are welcome.
