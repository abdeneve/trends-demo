import { Brief } from "../types/execution";

interface BriefViewProps {
  brief: Brief | null;
  markdownPath?: string | null;
  csvPath?: string | null;
}

export function BriefView({ brief, markdownPath, csvPath }: BriefViewProps) {
  if (!brief) {
    return (
      <div className="panel">
        <h2>Briefing reciente</h2>
        <p>Aquí verás el resultado más reciente cuando generes un briefing.</p>
      </div>
    );
  }

  return (
    <div className="panel">
      <header>
        <h2>Briefing: {brief.topic}</h2>
        <p>Generado el {new Date(brief.generated_at).toLocaleString()}</p>
      </header>
      <section className="grid two-columns" style={{ marginTop: "1rem" }}>
        <div>
          <h3>Señales de audiencia</h3>
          <ul>
            <li>
              <strong>Pains:</strong> {brief.seed_signals.pains.join(", ") || "—"}
            </li>
            <li>
              <strong>Hooks:</strong> {brief.seed_signals.hooks.join(", ") || "—"}
            </li>
            <li>
              <strong>Formatos:</strong>{" "}
              {brief.seed_signals.top_formats.join(", ") || "—"}
            </li>
            {brief.seed_signals.intents && (
              <li>
                <strong>Intenciones:</strong>{" "}
                {brief.seed_signals.intents.join(", ")}
              </li>
            )}
            {brief.seed_signals.objections && (
              <li>
                <strong>Objeciones:</strong>{" "}
                {brief.seed_signals.objections.join(", ")}
              </li>
            )}
          </ul>
        </div>
        <div>
          <h3>Exportaciones</h3>
          <ul>
            <li>
              Markdown:{" "}
              {markdownPath ? (
                <code>{markdownPath}</code>
              ) : (
                "No generado"
              )}
            </li>
            <li>
              CSV:{" "}
              {csvPath ? (
                <code>{csvPath}</code>
              ) : (
                "No generado"
              )}
            </li>
          </ul>
        </div>
      </section>
      <section style={{ marginTop: "2rem" }}>
        <h3>Ideas generadas</h3>
        <div className="ideas">
          {brief.ideas.map((idea, index) => (
            <div className="idea-card" key={index}>
              <h3>{idea.title}</h3>
              <p>
                <strong>Hook:</strong> {idea.hook}
              </p>
              <p>
                <strong>CTA:</strong> {idea.cta}
              </p>
              <p>
                <strong>Ángulo:</strong> {idea.angle || "—"}
              </p>
              <p>
                <strong>Novelty:</strong> {idea.novelty.toFixed(2)} |{" "}
                <strong>Feasibility:</strong> {idea.feasibility.toFixed(2)}
              </p>
              <div>
                <strong>Puntos clave:</strong>
                <ul>
                  {idea.key_points.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>
              <div className="tags">
                {idea.tags.map((tag) => (
                  <span className="tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

