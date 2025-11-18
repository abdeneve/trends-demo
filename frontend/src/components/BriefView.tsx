import { Brief } from "../types/execution";

interface BriefViewProps {
  brief: Brief | null;
  markdownPath?: string | null;
  csvPath?: string | null;
}

export function BriefView({ brief, markdownPath, csvPath }: BriefViewProps) {
  if (!brief) {
    return (
      <div className="glass-panel spacious flex h-full flex-col gap-4">
        <h2 className="text-2xl font-semibold text-white">Briefing reciente</h2>
        <p className="muted-text">
          Aqui veras el resultado mas reciente cuando generes un nuevo briefing.
        </p>
        <p className="text-sm text-slate-400">
          Conecta una seleccion manual y ejecuta el pipeline para desbloquear este resumen.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel spacious flex h-full flex-col gap-6">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">Ultimo brief</p>
        <h2 className="text-2xl font-semibold text-white">{brief.topic}</h2>
        <p className="muted-text">Generado el {new Date(brief.generated_at).toLocaleString()}</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
              Senales de audiencia
          </h3>
          <ul className="space-y-2 pt-3 text-sm text-slate-300">
            <li>
              <strong>Pains:</strong> {brief.seed_signals.pains.join(", ") || "-"}
            </li>
            <li>
              <strong>Hooks:</strong> {brief.seed_signals.hooks.join(", ") || "-"}
            </li>
            <li>
              <strong>Formatos:</strong> {brief.seed_signals.top_formats.join(", ") || "-"}
            </li>
            {brief.seed_signals.intents && (
              <li>
                <strong>Intenciones:</strong> {brief.seed_signals.intents.join(", ")}
              </li>
            )}
            {brief.seed_signals.objections && (
              <li>
                <strong>Objeciones:</strong> {brief.seed_signals.objections.join(", ")}
              </li>
            )}
          </ul>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Exportaciones
          </h3>
          <div className="space-y-3 pt-3 text-sm text-slate-300">
            <p>
              Markdown:{" "}
              {markdownPath ? <code className="text-xs text-white">{markdownPath}</code> : "No generado"}
            </p>
            <p>CSV: {csvPath ? <code className="text-xs text-white">{csvPath}</code> : "No generado"}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={markdownPath || undefined}
                target="_blank"
                rel="noreferrer"
                className={`btn-secondary ${markdownPath ? "" : "pointer-events-none opacity-40"}`}
              >
                Abrir Markdown
              </a>
              <a
                href={csvPath || undefined}
                target="_blank"
                rel="noreferrer"
                className={`btn-secondary ${csvPath ? "" : "pointer-events-none opacity-40"}`}
              >
                Descargar CSV
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="flex-1 space-y-4 overflow-y-auto pr-2">
        <h3 className="text-lg font-semibold text-white">Ideas generadas</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {brief.ideas.map((idea, index) => (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-panel" key={index}>
              <div className="space-y-2">
                <h4 className="text-xl font-semibold text-white">{idea.title}</h4>
                <p className="text-sm text-slate-300">
                  <strong>Hook:</strong> {idea.hook}
                </p>
                <p className="text-sm text-slate-300">
                  <strong>CTA:</strong> {idea.cta}
                </p>
                <p className="text-sm text-slate-300">
                  <strong>Angulo:</strong> {idea.angle || "-"}
                </p>
                <p className="text-sm text-slate-300">
                  <strong>Novelty:</strong> {idea.novelty.toFixed(2)} | <strong>Feasibility:</strong>{" "}
                  {idea.feasibility.toFixed(2)}
                </p>
                <div className="space-y-1 text-sm text-slate-300">
                  <strong>Puntos clave:</strong>
                  <ul className="list-disc space-y-1 pl-5">
                    {idea.key_points.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {idea.tags.map((tag) => (
                    <span className="tag-chip" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
