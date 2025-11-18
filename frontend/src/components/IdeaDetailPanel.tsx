import { useEffect, useState, type ReactNode } from "react";
import { IdeaDetail } from "../types/idea";

interface IdeaDetailPanelProps {
  idea: IdeaDetail | null;
  loading: boolean;
  error: string | null;
  onClear: () => void;
  className?: string;
}

type TabKey = "resumen" | "mensajes" | "acciones";

export function IdeaDetailPanel({ idea, loading, error, onClear, className }: IdeaDetailPanelProps) {
  const baseClasses = ["glass-panel", "spacious", "space-y-4", className ?? ""].join(" ").trim();
  const [activeTab, setActiveTab] = useState<TabKey>("resumen");

  useEffect(() => {
    setActiveTab("resumen");
  }, [idea?.id]);

  if (loading) {
    return (
      <div className={baseClasses}>
        <h2 className="text-2xl font-semibold text-white">Detalle de la idea</h2>
        <p className="muted-text">Cargando detalle...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={baseClasses}>
        <h2 className="text-2xl font-semibold text-white">Detalle de la idea</h2>
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
        <button type="button" onClick={onClear} className="btn-secondary">
          Limpiar seleccion
        </button>
      </div>
    );
  }

  if (!idea) {
    return (
      <div className={baseClasses}>
        <h2 className="text-2xl font-semibold text-white">Detalle de la idea</h2>
        <p className="muted-text">Selecciona una fila de la tabla para ver la informacion completa.</p>
      </div>
    );
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: "resumen", label: "Resumen" },
    { key: "mensajes", label: "Mensajes clave" },
    { key: "acciones", label: "Acciones" },
  ];

  const renderResumen = () => (
    <div className="space-y-4">
      <IdeaSection title="Hook">{idea.hook}</IdeaSection>
      <IdeaSection title="CTA">{idea.cta}</IdeaSection>
      <IdeaSection title="Angulo">{idea.angle || "-"}</IdeaSection>
      <div className="grid gap-3 sm:grid-cols-2">
        <IdeaSection title="Novelty">{idea.novelty.toFixed(2)}</IdeaSection>
        <IdeaSection title="Feasibility">{idea.feasibility.toFixed(2)}</IdeaSection>
      </div>
      <IdeaSection title="Tags">
        <div className="flex flex-wrap gap-2">
          {idea.tags.map((tag) => (
            <span className="tag-chip" key={`${idea.id}-tag-${tag}`}>
              {tag}
            </span>
          ))}
        </div>
      </IdeaSection>
    </div>
  );

  const renderMensajes = () => (
    <div className="space-y-4">
      <IdeaSection title="Puntos clave">
        <ul className="list-disc space-y-1 pl-5 text-slate-200">
          {idea.key_points.map((point, index) => (
            <li key={`${idea.id}-point-${index}`}>{point}</li>
          ))}
        </ul>
      </IdeaSection>
      {idea.evidence && idea.evidence.length > 0 && (
        <IdeaSection title="Evidencia">
          <ul className="list-disc space-y-1 pl-5 text-slate-200">
            {idea.evidence.map((item, index) => (
              <li key={`${idea.id}-evidence-${index}`}>{item}</li>
            ))}
          </ul>
        </IdeaSection>
      )}
    </div>
  );

  const renderAcciones = () => (
    <div className="space-y-4">
      <IdeaSection title="Thumbnail prompt">{idea.thumbnail_prompt}</IdeaSection>
      <IdeaSection title="CTR estimado">
        {idea.estimated_ctr != null ? `${(idea.estimated_ctr * 100).toFixed(1)}%` : "No disponible"}
      </IdeaSection>
      <IdeaSection title="Tiempo de produccion estimado">
        {idea.production_time_minutes != null ? `${idea.production_time_minutes} minutos` : "No disponible"}
      </IdeaSection>
      {idea.source_videos && idea.source_videos.length > 0 && (
        <IdeaSection title="Videos fuente">
          <ul className="list-disc space-y-1 pl-5 text-slate-200">
            {idea.source_videos.map((video, index) => (
              <li key={`${idea.id}-video-${index}`}>{video}</li>
            ))}
          </ul>
        </IdeaSection>
      )}
    </div>
  );

  const tabContent: Record<TabKey, ReactNode> = {
    resumen: renderResumen(),
    mensajes: renderMensajes(),
    acciones: renderAcciones(),
  };

  return (
    <div className={baseClasses}>
      <header>
        <h2 className="text-2xl font-semibold text-white">{idea.title}</h2>
        <p className="muted-text">
          Brief #{idea.brief_id} - Novelty {idea.novelty.toFixed(2)} - Feasibility {idea.feasibility.toFixed(2)}
        </p>
      </header>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/5 p-1">
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 rounded-2xl px-3 py-2 text-xs font-semibold uppercase tracking-wide ${
                isActive ? "bg-accent/30 text-white" : "text-slate-400"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="panel-scroll space-y-4">{tabContent[activeTab]}</div>

      <button type="button" onClick={onClear} className="btn-secondary">
        Limpiar seleccion
      </button>
    </div>
  );
}

function IdeaSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-2xl border border-white/5 bg-white/5 p-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      <div className="text-sm text-slate-100">{children}</div>
    </section>
  );
}
