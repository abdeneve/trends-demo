from __future__ import annotations

import json
import os
import random
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Sequence

from dotenv import load_dotenv

load_dotenv()

TREND_INSIGHT_SYSTEM_PROMPT = """
Você é um estrategista sênior de conteúdo para o YouTube.
Sua tarefa é gerar exatamente 10 ideias de vídeo acionáveis usando os sinais de audiência fornecidos (dores, ganchos, formatos).
Cada ideia deve incluir:
- title (<= 60 caracteres, concreto e de alto impacto)
- hook (uma frase)
- key_points (lista com 3 tópicos concisos)
- cta (uma chamada para ação acionável)
- tags (lista de 12 a 15 tags relevantes)
- thumbnail_prompt (prompt utilizável por uma ferramenta de imagem)
- novelty (float 0-1)
- feasibility (float 0-1)
Garanta diversidade em todo o conjunto e mire em um tempo de produção de 7 a 10 minutos.
Retorne um array JSON estrito chamado Idea com 10 objetos seguindo esse esquema.
"""


@dataclass
class GenerationContext:
    topic: str
    videos: Sequence[Dict[str, Any]]
    signals: Dict[str, Any]


def _format_context(context: GenerationContext) -> str:
    """Prepare a compact textual context payload for the LLM."""
    video_lines = []
    for video in context.videos:
        video_lines.append(
            f"- {video.get('title')} ({video.get('video_id')}) | views={video.get('view_count')} | "
            f"published={video.get('published_at')}"
        )
    signal_lines = []
    for key in ["pains", "hooks", "top_formats", "intents", "objections"]:
        values = context.signals.get(key) or []
        if values:
            signal_lines.append(f"{key}: {', '.join(values)}")

    return (
        f"Topic: {context.topic}\n\n"
        "Relevant videos:\n"
        + "\n".join(video_lines or ["- none"])
        + "\n\nAudience signals:\n"
        + "\n".join(signal_lines or ["- none"])
    )


def _parse_json_payload(raw_output: str) -> List[Dict[str, Any]]:
    """Try to extract a JSON array from a large language model response."""
    raw_output = raw_output.strip()
    try:
        parsed = json.loads(raw_output)
        if isinstance(parsed, dict) and "ideas" in parsed:
            parsed = parsed["ideas"]
        if not isinstance(parsed, list):
            raise ValueError("Parsed JSON is not a list")
        return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"[\s*\{\}.*\s*]", raw_output, re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list):
                return parsed
        except json.JSONDecodeError:
            pass
    raise ValueError("Could not parse JSON output from LLM")


def _fallback_generate(context: GenerationContext) -> List[Dict[str, Any]]:
    """Fallback generator when no LLM is configured."""
    from app.agents.tools import tags_generator, thumbnail_prompt_builder  # Local import to avoid cycle

    base_angles = [
        "lead conversion",
        "technical setup",
        "pricing story",
        "case study",
        "myth busting",
        "battle of tools",
        "playbook in 10 minutes",
        "lead magnet funnel",
        "realtime workflow",
        "benchmark report",
    ]
    pains = context.signals.get("pains") or ["workflow friction"]
    hooks = context.signals.get("hooks") or ["Learn in 10 minutes"]
    random.seed(42)
    ideas: List[Dict[str, Any]] = []
    for index in range(10):
        angle = base_angles[index % len(base_angles)]
        title = f"{context.topic}: {angle.title()[:45]}"
        hook = hooks[index % len(hooks)]
        key_points = [
            f"Pain to solve: {pains[index % len(pains)]}",
            f"Angle: {angle}",
            "Action steps broken into 10 minutes",
        ]
        cta = "Subscribe for next workflow breakdown"
        tags = tags_generator(context.topic)
        thumbnail_prompt = thumbnail_prompt_builder(title=title, angle=angle)
        ideas.append(
            {
                "title": title[:60],
                "hook": hook,
                "key_points": key_points,
                "cta": cta,
                "tags": tags,
                "thumbnail_prompt": thumbnail_prompt,
                "angle": angle,
                "novelty": round(0.55 + index * 0.02, 2),
                "feasibility": round(0.85 - index * 0.01, 2),
            }
        )
    return ideas


def generate_ideas(topic: str, videos: Sequence[Dict[str, Any]], signals: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Generate 10 ideas through the TrendInsight agent."""
    context = GenerationContext(topic=topic, videos=videos, signals=signals)

    try:
        from crewai import Agent, Crew, LLM, Process, Task
    except ImportError:
        return _fallback_generate(context)

    llm_model = os.getenv("CREWAI_MODEL") or "gpt-4o-mini"
    llm = LLM(model=llm_model, temperature=0.4)
    agent = Agent(
        name="TrendInsightAgent",
        role="Senior YouTube content strategist",
        goal="Combine signals and craft 10 actionable video ideas",
        backstory="You analyze audience pains, hooks, and popular formats to deliver briefs ready for production.",
        allow_delegation=False,
        verbose=False,
        llm=llm,
    )

    description = TREND_INSIGHT_SYSTEM_PROMPT + "\n\n" + _format_context(context)
    expected_output = (
        "Return a JSON array of 10 Idea objects with keys: "
        "title, hook, key_points, cta, tags, thumbnail_prompt, novelty, feasibility. "
        "key_points must contain exactly 3 items and tags must contain 12-15 items."
    )
    task = Task(description=description, expected_output=expected_output, agent=agent)

    crew = Crew(agents=[agent], tasks=[task], process=Process.sequential, verbose=False)

    try:
        result = crew.kickoff()
    except Exception:  # pragma: no cover - surfaces as configuration error
        return _fallback_generate(context)

    raw_output = ""
    for attr in ("raw", "output", "result", "final_output"):
        if hasattr(result, attr):
            raw_output = getattr(result, attr)
            break
    if not raw_output:
        raw_output = str(result)

    try:
        ideas = _parse_json_payload(raw_output)
    except ValueError:
        ideas = _fallback_generate(context)

    return ideas[:10]
