import { IdeaDetail } from "../types/idea";

interface IdeaDetailPanelProps {
  idea: IdeaDetail | null;
  loading: boolean;
  error: string | null;
  onClear: () => void;
}

export function IdeaDetailPanel({
  idea,
  loading,
  error,
  onClear,
}: IdeaDetailPanelProps) {
  if (loading) {
    return (
      <div className="panel">
        <h2>Detalle de la idea</h2>
        <p>Cargando detalle...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="panel">
        <h2>Detalle de la idea</h2>
        <p className="error">{error}</p>
        <button type="button" onClick={onClear} style={{ marginTop: "1rem" }}>
          Limpiar selección
        </button>
      </div>
    );
  }

  if (!idea) {
    return (
      <div className="panel">
        <h2>Detalle de la idea</h2>
        <p>Selecciona una fila de la tabla para ver la información completa.</p>
      </div>
    );
  }

  return (
    <div className="panel">
      <header>
        <h2>{idea.title}</h2>
        <p>
          Brief #{idea.brief_id} · Novelty {idea.novelty.toFixed(2)} ·
          Feasibility {idea.feasibility.toFixed(2)}
        </p>
      </header>
      <section className="idea-detail-section">
        <h3>Hook</h3>
        <p>{idea.hook}</p>
      </section>
      <section className="idea-detail-section">
        <h3>CTA</h3>
        <p>{idea.cta}</p>
      </section>
      <section className="idea-detail-section">
        <h3>Ángulo</h3>
        <p>{idea.angle || "—"}</p>
      </section>
      <section className="idea-detail-section">
        <h3>Puntos clave</h3>
        <ul>
          {idea.key_points.map((point, index) => (
            <li key={`${idea.id}-point-${index}`}>{point}</li>
          ))}
        </ul>
      </section>
      <section className="idea-detail-section">
        <h3>Tags</h3>
        <div className="tags">
          {idea.tags.map((tag) => (
            <span className="tag" key={`${idea.id}-tag-${tag}`}>
              {tag}
            </span>
          ))}
        </div>
      </section>
      <section className="idea-detail-section">
        <h3>Thumbnail prompt</h3>
        <p>{idea.thumbnail_prompt}</p>
      </section>
      <section className="idea-detail-section">
        <h3>CTR estimado</h3>
        <p>
          {idea.estimated_ctr != null
            ? `${(idea.estimated_ctr * 100).toFixed(1)}%`
            : "No disponible"}
        </p>
      </section>
      <section className="idea-detail-section">
        <h3>Tiempo de producción estimado</h3>
        <p>
          {idea.production_time_minutes != null
            ? `${idea.production_time_minutes} minutos`
            : "No disponible"}
        </p>
      </section>
      {idea.source_videos && idea.source_videos.length > 0 && (
        <section className="idea-detail-section">
          <h3>Videos fuente</h3>
          <ul>
            {idea.source_videos.map((video, index) => (
              <li key={`${idea.id}-video-${index}`}>{video}</li>
            ))}
          </ul>
        </section>
      )}
      {idea.evidence && idea.evidence.length > 0 && (
        <section className="idea-detail-section">
          <h3>Evidencia</h3>
          <ul>
            {idea.evidence.map((item, index) => (
              <li key={`${idea.id}-evidence-${index}`}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      <button type="button" onClick={onClear} style={{ marginTop: "1.5rem" }}>
        Limpiar selección
      </button>
    </div>
  );
}
