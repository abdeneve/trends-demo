import { FormEvent, useState } from "react";
import { VideoSelectionDetail, YouTubeVideoResult } from "../types/youtube";

interface SelectionPanelProps {
  selected: YouTubeVideoResult[];
  maxSelectable: number;
  onRemove: (videoId: string) => void;
  onMove: (videoId: string, direction: "up" | "down") => void;
  onClear: () => void;
  onSave: (label?: string) => Promise<void>;
  saving: boolean;
  saveError?: string | null;
  savedSelection?: VideoSelectionDetail | null;
  onUseSelection?: (selectionId: number) => void;
  className?: string;
}

export function SelectionPanel({
  selected,
  maxSelectable,
  onRemove,
  onMove,
  onClear,
  onSave,
  saving,
  saveError,
  savedSelection,
  onUseSelection,
  className,
}: SelectionPanelProps) {
  const [label, setLabel] = useState("");
  const [copied, setCopied] = useState(false);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    await onSave(label.trim() || undefined);
    setLabel("");
  };

  const handleCopyId = async () => {
    if (!savedSelection?.id) {
      return;
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(String(savedSelection.id));
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const panelClasses = ["glass-panel", "dense", "space-y-5", "flex", "flex-col", className ?? ""]
    .join(" ")
    .trim();

  return (
    <section className={panelClasses}>
      <header className="space-y-1">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
          Seleccion
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-semibold text-white">Seleccion manual</h2>
          <span className="text-sm text-slate-400">
            {selected.length}/{maxSelectable} videos
          </span>
        </div>
      </header>

      {selected.length === 0 ? (
        <p className="muted-text">
          Aun no seleccionas videos. Agrega elementos desde los resultados para definir el orden del pipeline.
        </p>
      ) : (
        <ul className="divide-y divide-white/5 rounded-2xl border border-white/5">
          {selected.map((video, index) => (
            <li key={video.video_id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-white">
                  {index + 1}. {video.title}
                </p>
                <p className="text-xs text-slate-400">{video.channel_title ?? "Canal"}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onMove(video.video_id, "up")}
                  disabled={index === 0}
                  className="btn-secondary px-3 py-1 text-xs"
                >
                  Arriba
                </button>
                <button
                  type="button"
                  onClick={() => onMove(video.video_id, "down")}
                  disabled={index === selected.length - 1}
                  className="btn-secondary px-3 py-1 text-xs"
                >
                  Abajo
                </button>
                <button
                  type="button"
                  className="btn-danger px-3 py-1 text-xs"
                  onClick={() => onRemove(video.video_id)}
                >
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onClear} disabled={selected.length === 0} className="btn-ghost">
          Limpiar seleccion
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-400" htmlFor="selection-label">
            Etiqueta (opcional)
          </label>
          <input
            id="selection-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Ej. Videos funnel awareness"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-accent focus:outline-none"
          />
        </div>
        <button type="submit" disabled={selected.length === 0 || saving} className="btn-primary">
          {saving ? "Guardando..." : "Guardar seleccion"}
        </button>
        {saveError && (
          <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">{saveError}</p>
        )}
      </form>

      {savedSelection && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm text-white">
            Seleccion #{savedSelection.id} guardada{" "}
            <span className="text-slate-400">
              ({savedSelection.video_count} videos - {savedSelection.topic})
            </span>
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={handleCopyId} className="btn-secondary">
              {copied ? "ID copiado" : "Copiar ID"}
            </button>
            {onUseSelection && (
              <button type="button" className="btn-primary" onClick={() => onUseSelection(savedSelection.id)}>
                Usar en pipeline
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
