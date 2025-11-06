# Pipeline Multi‑Agente para YouTube Trends (Idea → Brief → Tags → Thumbnail Prompt)

**Objetivo de la demo (7–10 min):** partir de un *topic* dado por la audiencia y terminar con un **brief publicable** con 10 ideas (títulos, ganchos, 3 bullets clave, CTA, tags y prompt de thumbnail), guardados en SQLite.

---

## 1) Arquitectura (alto nivel)

```
[Topic Input]
    │
    ▼
[VideoHunterAgent]  —(API real de YouTube)
    │
    ▼
[CommentAnalyzerAgent] —(API real de YouTube)
    │   └── Señales: pains, ganchos, formatos, intención
    ▼
[TrendInsightAgent]
    ├─ Genera 10 ideas (Title, Hook, 3 bullets, CTA, Tags, ThumbnailPrompt)
    ├─ Scoring (novelty, feasibility)
    └─ Dedup (diversidad de ángulos)
    │
    ▼
[Guardar] — SQLite
```

---

## 2) Requisitos y stack

- **Lenguaje:** Python 3.12
- **Gestor de Paquetes:** UV
- **Orquestación multi‑agente:** CrewAI
- **Datos/ETL:** pandas
- **Validación:** pydantic

**Estructura de carpetas**

```
/trends-demo
  /agents
    config.yaml
    tools.py
    prompts.py
    models.py
  /connectors
    youtube_api.py
  /services
    persist_sqlite.py
  /db
    schema.sql
    trends.sqlite
  /config
    .env.example
  run.py
  pyproject.toml
  uv.lock
  README.md
```

**pyproject.toml (mínimo, UV)**

```
[project]
name = "trends-demo"
version = "0.1.0"
description = "Pipeline Multi-Agente YouTube Trends"
requires-python = ">=3.12"

dependencies = [
  "crewai",
  "pandas",
  "pydantic",
  "python-dateutil",
  "google-api-python-client",  # YouTube Data API
  "google-auth",
  "google-auth-oauthlib",
  "python-dotenv"
]

[tool.uv]
dev-dependencies = [
  "pytest",
  "ruff",
  "mypy"
]
```

---

---

## 3) Definiciones de agentes (CrewAI‑style)

**agents/config.yaml**

```yaml
agents:
  - name: VideoHunterAgent
    role: "Descobrir vídeos relevantes para o tema dado"
    goals:
      - "Entregar 10 vídeos com id, título, visualizações e data"
    tools: ["youtube_search_videos"]

  - name: CommentAnalyzerAgent
    role: "Analisar comentários para extrair dores, objeções, ganchos e formatos que funcionam"
    goals:
      - "Agrupar (clusterizar) feedback e priorizar por intenção e engajamento"
    tools: ["youtube_fetch_comments", "comment_signal_extractor"]

  - name: TrendInsightAgent
    role: "Combinar sinais e gerar 10 ideias acionáveis (Title, Hook, 3 bullets, CTA, Tags, ThumbnailPrompt)"
    goals:
      - "Maximizar clareza, novidade e viabilidade em 7–10 min"
    tools: ["idea_ranker", "thumbnail_prompt_builder", "tags_generator", "export_markdown", "export_csv"]

tasks:
  - name: find_videos
    agent: VideoHunterAgent
    output: videos_list

  - name: analyze_comments
    agent: CommentAnalyzerAgent
    input: videos_list
    output: audience_signals

  - name: produce_brief
    agent: TrendInsightAgent
    input: [videos_list, audience_signals]
    output: content_brief_10
```

---

## 4) Modelos de datos (pydantic)

**agents/models.py**

```python
from __future__ import annotations
from typing import List, Optional, Literal
from datetime import datetime
from pydantic import BaseModel, Field, HttpUrl, NonNegativeInt, conlist

# ==============================
# Modelos alinhados à arquitetura
# (API real do YouTube + persistência SQLite)
# ==============================

class YouTubeVideo(BaseModel):
    """Vídeo retornado pela YouTube Data API."""
    video_id: str
    title: str = Field(max_length=200)
    channel_id: Optional[str] = None
    channel_title: Optional[str] = None
    url: Optional[HttpUrl] = None
    view_count: Optional[NonNegativeInt] = None
    published_at: Optional[datetime] = None
    lang: Optional[str] = Field(default=None, description="Idioma detectado ou informado")
    relevance_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)

class YouTubeComment(BaseModel):
    """Comentário individual agregado por vídeo."""
    comment_id: Optional[str] = None
    video_id: str
    author: Optional[str] = None
    text: str
    like_count: Optional[NonNegativeInt] = 0
    reply_count: Optional[NonNegativeInt] = 0
    published_at: Optional[datetime] = None
    sentiment: Optional[Literal["positive", "neutral", "negative"]] = None
    intent: Optional[str] = Field(default=None, description="Intenção inferida: dúvida, compra, objeção, etc.")

class AudienceSignals(BaseModel):
    """Sinais consolidados para orientar a geração do brief."""
    pains: List[str]
    hooks: List[str]
    top_formats: List[str]
    intents: Optional[List[str]] = None
    objections: Optional[List[str]] = None

class Idea(BaseModel):
    """Unidade publicável (título + gancho + bullets + CTA + tags + thumbnail)."""
    title: str = Field(max_length=60)
    hook: str
    key_points: List[str] = Field(min_items=3, max_items=5)
    cta: str
    tags: List[str] = Field(min_items=8, max_items=18)
    thumbnail_prompt: str
    angle: Optional[str] = None
    source_videos: Optional[List[str]] = Field(default=None, description="IDs YouTube usados como referência")
    evidence: Optional[List[str]] = Field(default=None, description="Trechos/comentários que motivaram a ideia")
    novelty: float = Field(ge=0.0, le=1.0)
    feasibility: float = Field(ge=0.0, le=1.0)
    estimated_ctr: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    production_time_minutes: Optional[NonNegativeInt] = 10

class ContentBrief(BaseModel):
    """Brief final que será salvo no SQLite e exportado."""
    topic: str
    generated_at: datetime
    seed_signals: AudienceSignals
    ideas: conlist(Idea, min_length=10, max_length=10)
```

---

## 5) Herramientas (extracto clave)

**agents/tools.py**

```python
import os
from typing import List, Dict, Optional, Iterable
from datetime import datetime
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from dotenv import load_dotenv

# ======================================
# Conexión real a YouTube Data API (v3)
# ======================================

load_dotenv()
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")

def _yt():
    """Cliente YouTube usando API Key.
    Para OAuth, sustituir por flow InstalledAppFlow y credentials.
    """
    if not YOUTUBE_API_KEY:
        raise RuntimeError("Falta YOUTUBE_API_KEY en .env")
    return build("youtube", "v3", developerKey=YOUTUBE_API_KEY)

# 1) Búsqueda de videos (API real)

def youtube_search_videos(topic: str, max_results: int = 10) -> List[Dict]:
    svc = _yt()
    res = svc.search().list(
        q=topic,
        part="snippet",
        type="video",
        maxResults=min(max_results, 50),
        order="relevance",
        safeSearch="none",
    ).execute()

    items = res.get("items", [])
    videos: List[Dict] = []
    for it in items:
        vid = it["id"]["videoId"]
        sn = it["snippet"]
        videos.append({
            "video_id": vid,
            "title": sn.get("title"),
            "channel_id": sn.get("channelId"),
            "channel_title": sn.get("channelTitle"),
            "url": f"https://www.youtube.com/watch?v={vid}",
            "view_count": None,
            "published_at": datetime.fromisoformat(sn["publishedAt"].replace("Z", "+00:00")),
            "lang": sn.get("defaultAudioLanguage") or sn.get("defaultLanguage"),
            "relevance_score": 0.8,
        })

    # Enriquecer con estadísticas (views)
    try:
        if videos:
            ids = ",".join(v["video_id"] for v in videos)
            stats = svc.videos().list(part="statistics", id=ids).execute()
            st_map = {x["id"]: x["statistics"] for x in stats.get("items", [])}
            for v in videos:
                if v["video_id"] in st_map:
                    v["view_count"] = int(st_map[v["video_id"]].get("viewCount", "0"))
    except HttpError:
        pass

    return videos

# 2) Comentarios por video (API real)

def youtube_fetch_comments(video_ids: Iterable[str], max_per_video: int = 10) -> List[Dict]:
    svc = _yt()
    out: List[Dict] = []
    for vid in video_ids:
        page_token = None
        fetched = 0
        while fetched < max_per_video:
            req = svc.commentThreads().list(
                part="snippet",
                videoId=vid,
                maxResults=min(100, max_per_video - fetched),
                order="relevance",
                textFormat="plainText",
                pageToken=page_token,
            )
            data = req.execute()
            for it in data.get("items", []):
                sn = it["snippet"]["topLevelComment"]["snippet"]
                out.append({
                    "comment_id": it["id"],
                    "video_id": vid,
                    "author": sn.get("authorDisplayName"),
                    "text": sn.get("textDisplay", ""),
                    "like_count": sn.get("likeCount", 0),
                    "reply_count": it["snippet"].get("totalReplyCount", 0),
                    "published_at": datetime.fromisoformat(sn["publishedAt"].replace("Z", "+00:00")),
                })
                fetched += 1
                if fetched >= max_per_video:
                    break
            page_token = data.get("nextPageToken")
            if not page_token:
                break
    return out

# 3) Extractor de señales -> AudienceSignals

def comment_signal_extractor(comments: List[Dict]) -> Dict:
    pains, hooks, intents, objections = set(), set(), set(), set()
    for c in comments:
        t = (c.get("text") or "").lower()
        if "price" in t or "pricing" in t:
            pains.add("Preço e packaging")
        if "latency" in t or "slow" in t:
            pains.add("Latência e roteamento de modelos")
        if "compare" in t and ("crewai" in t or "autogen" in t):
            pains.add("Comparativo CrewAI vs Autogen")
        if "10 min" in t or "10-min" in t:
            hooks.add("Implementável em 10 minutos")
        if "how do i" in t or "tutorial" in t:
            intents.add("Aprendizado/Implementação")
        if "does it work" in t or "scam" in t:
            objections.add("Ceticismo/Prova")
    return {
        "pains": sorted(pains),
        "hooks": sorted(hooks),
        "top_formats": ["tutorial 10-min", "caso real com métrica", "comparativo A vs B"],
        "intents": sorted(intents),
        "objections": sorted(objections),
    }

# 4) Ranker y utilidades

def idea_ranker(ideas: List[Dict]) -> List[Dict]:
    return sorted(ideas, key=lambda x: -(x["novelty"]*0.6 + x["feasibility"]*0.4))


def thumbnail_prompt_builder(title: str, angle: str) -> str:
    return (
        f"16:9, cinematic photo, title overlay '{title}', focus on {angle}, "
        "studio lighting, high detail, depth of field, crisp typography"
    )


def tags_generator(core: str) -> List[str]:
    base = [
        "ai", "aiagents", "automation", "crewai", "autogen", "productivity",
        "business", "workflows", "2025", "tutorial", "marketing", "sales",
        "agents", "trends2025",
    ]
    return list(dict.fromkeys(base + [core.replace(" ", "")]))[:15]

# 5) Guardar en SQLite


```

---

## 6) Prompting (personas y plantillas)

**agents/prompts.py (extracto de sistema para TrendInsightAgent)**

```text
Eres un estratega senior de contenidos para YouTube.
Tarea: generar 10 ideas accionables a partir de señales de audiencia (pains, hooks, formatos). Para cada idea produce:
- Title (≤60 chars, sin clickbait vacío)
- Hook (1 frase)
- 3 Key Points (bullets concisos)
- CTA (acción concreta)
- Tags (12–15)
- ThumbnailPrompt (plantilla de herramienta)
- novelty (0–1), feasibility (0–1)
Criterios: claridad, novedad útil, viabilidad en 7–10 minutos, diversidad entre ideas.
Formato: JSON estricto (lista de 10 objetos Idea).
```



---

## 7) Orquestación (run.py — esqueleto)

```python
from agents.tools import (
    youtube_search_videos,
    youtube_fetch_comments,
    comment_signal_extractor,
    idea_ranker,
    export_markdown,
    export_csv,
)
from agents.models import AudienceSignals, Idea, ContentBrief
from services.persist_sqlite import save_brief  # persiste en backend/db/trends.sqlite
from datetime import datetime

TOPIC = "Agentes de IA para negocios 2025"

# 1) Hunter (YouTube API real)
videos = youtube_search_videos(TOPIC, max_results=10)
video_ids = [v["video_id"] for v in videos]

# 2) Analyzer (YouTube API real + señales)
comments = youtube_fetch_comments(video_ids, max_per_video=50)
signals_dict = comment_signal_extractor(comments)
signals = AudienceSignals(**signals_dict)

# 3) Generator (LLM) — usa prompts/persona
from agents.prompts import generate_ideas  # función que llama al LLM y devuelve lista[dict]

ideas_raw = generate_ideas(topic=TOPIC, videos=videos, signals=signals.model_dump())

# Validación y normalización a esquema Idea (pydantic)
validated_ideas = [Idea(**i).model_dump() for i in ideas_raw][:10]
assert len(validated_ideas) == 10, "Se requieren exactamente 10 ideas"

# 4) Rank + Persist + Export
ideas = idea_ranker(validated_ideas)

brief = ContentBrief(
    topic=TOPIC,
    generated_at=datetime.utcnow(),
    seed_signals=signals,
    ideas=[Idea(**i) for i in ideas],  # pydantic exigirá 10 ítems
)
save_brief(brief)              # guarda en SQLite
save_ideas(ideas)              # guarda en SQLite

print(f"✓ {len(videos)} videos, {len(comments)} comments → brief con 10 ideas (SQLite)")
```

---

## 8) Métricas de éxito y validaciones

- **Brief listo**: 10 ideas con todos los campos en < 3 min.
- **Diversidad**: similitud (título/ángulo) < 0.7 entre ideas.
- **Viabilidad**: ≥ 8 ideas con `feasibility ≥ 0.7`.
- **Accionabilidad**: cada idea con CTA y 3 bullets claros.



---

##
