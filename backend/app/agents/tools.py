from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence

from dotenv import load_dotenv
import pandas as pd

from app.connectors.youtube_api import fetch_comments, search_videos

load_dotenv()


def youtube_search_videos(
    topic: str,
    max_results: int = 10,
    *,
    order: str = "relevance",
    language: Optional[str] = None,
) -> List[Dict]:
    """Wrapper around the YouTube connector to keep agent tooling simple."""
    return search_videos(topic=topic, max_results=max_results, order=order, language=language)


def youtube_fetch_comments(video_ids: Iterable[str], max_per_video: int = 10) -> List[Dict]:
    """Wrapper around the comment fetcher connector."""
    return fetch_comments(video_ids=video_ids, max_per_video=max_per_video)


def comment_signal_extractor(comments: List[Dict]) -> Dict:
    """Extract audience insights from raw comment payloads."""
    pains, hooks, intents, objections = set(), set(), set(), set()

    for comment in comments:
        text = (comment.get("text") or "").lower()
        if "price" in text or "pricing" in text:
            pains.add("Pricing and packaging doubts")
        if "latency" in text or "slow" in text:
            pains.add("Latency and routing concerns")
        if "compare" in text and ("crewai" in text or "autogen" in text):
            pains.add("CrewAI versus Autogen comparison")
        if "10 min" in text or "10-minute" in text or "10 minutes" in text:
            hooks.add("Implemented in 10 minutes")
        if "tutorial" in text or "how do i" in text:
            intents.add("How-to or implementation intent")
        if "does it work" in text or "scam" in text or "too good" in text:
            objections.add("Skepticism and proof needed")

    return {
        "pains": sorted(pains),
        "hooks": sorted(hooks),
        "top_formats": [
            "10-minute tutorial",
            "Case study with metric",
            "Comparison A vs B",
        ],
        "intents": sorted(intents),
        "objections": sorted(objections),
    }


def idea_ranker(ideas: List[Dict]) -> List[Dict]:
    """Prioritize ideas by novelty and feasibility score."""
    return sorted(ideas, key=lambda idea: -(idea.get("novelty", 0) * 0.6 + idea.get("feasibility", 0) * 0.4))


def thumbnail_prompt_builder(title: str, angle: str) -> str:
    """Construct a thumbnail prompt used by the image generation tool."""
    focus = angle or "the core promise"
    return (
        "16:9, cinematic photo, title overlay '{title}', focus on {focus}, "
        "studio lighting, high detail, depth of field, crisp typography"
    ).format(title=title, focus=focus)


def tags_generator(core: str) -> List[str]:
    """Generate a list of tags combining a base vocabulary with the core topic."""
    base_tags = [
        "ai",
        "aiagents",
        "automation",
        "crewai",
        "autogen",
        "productivity",
        "business",
        "workflows",
        "2025",
        "tutorial",
        "marketing",
        "sales",
        "agents",
        "trends2025",
    ]
    deduped = list(dict.fromkeys(base_tags + [core.replace(" ", "")]))
    return deduped[:15]


def export_markdown(brief, output_path: Path | str | None = None) -> Path:
    """Export a content brief to markdown."""
    from app.agents.models import ContentBrief  # Local import to avoid circular dependency

    if not isinstance(brief, ContentBrief):
        raise TypeError("export_markdown expects a ContentBrief instance")

    path = Path(output_path or f"brief_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.md")
    lines = [
        f"# Content Brief for {brief.topic}",
        "",
        f"- Generated at: {brief.generated_at.isoformat()}",
        f"- Pains: {', '.join(brief.seed_signals.pains) or 'N/A'}",
        f"- Hooks: {', '.join(brief.seed_signals.hooks) or 'N/A'}",
        f"- Top Formats: {', '.join(brief.seed_signals.top_formats) or 'N/A'}",
    ]
    if brief.seed_signals.intents:
        lines.append(f"- Intents: {', '.join(brief.seed_signals.intents)}")
    if brief.seed_signals.objections:
        lines.append(f"- Objections: {', '.join(brief.seed_signals.objections)}")
    lines.append("")

    for idx, idea in enumerate(brief.ideas, start=1):
        lines.extend(
            [
                f"## Idea {idx}: {idea.title}",
                "",
                f"**Hook:** {idea.hook}",
                "",
                "**Key Points:**",
            ]
        )
        for point in idea.key_points:
            lines.append(f"- {point}")
        lines.extend(
            [
                "",
                f"**CTA:** {idea.cta}",
                f"**Tags:** {', '.join(idea.tags)}",
                f"**Thumbnail Prompt:** {idea.thumbnail_prompt}",
                f"**Scores:** novelty={idea.novelty:.2f}, feasibility={idea.feasibility:.2f}",
                "",
            ]
        )
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def export_csv(ideas: Sequence, output_path: Path | str | None = None) -> Path:
    """Export a list of ideas to CSV."""
    if not ideas:
        raise ValueError("export_csv requires at least one idea")

    def _normalize(item):
        if hasattr(item, "model_dump"):
            return item.model_dump()
        return dict(item)

    rows = [_normalize(idea) for idea in ideas]
    path = Path(output_path or f"ideas_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv")
    df = pd.DataFrame(rows)
    df["key_points"] = df["key_points"].apply(json.dumps)
    df["tags"] = df["tags"].apply(json.dumps)
    if "seed_signals" in df.columns:
        df.drop(columns=["seed_signals"], inplace=True)
    df.to_csv(path, index=False)
    return path
