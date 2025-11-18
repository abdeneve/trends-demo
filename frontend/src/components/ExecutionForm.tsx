import { FormEvent, useCallback, useEffect, useState } from "react";
import { RunExecutionRequest } from "../types/execution";
import { useVideoSelections } from "../state/useVideoSelections";
import { VideoSelectionDetail } from "../types/youtube";

interface ExecutionFormProps {
  loading: boolean;
  onSubmit: (payload: RunExecutionRequest) => Promise<void> | void;
  onNavigateToYoutube?: () => void;
  initialSelectionId?: number | null;
  onSelectionApplied?: () => void;
}

export function ExecutionForm({
  loading,
  onSubmit,
  onNavigateToYoutube,
  initialSelectionId,
  onSelectionApplied,
}: ExecutionFormProps) {
  const [commentsPerVideo, setCommentsPerVideo] = useState(5);
  const [selectionId, setSelectionId] = useState(
    initialSelectionId ? String(initialSelectionId) : ""
  );
  const [selectionDetail, setSelectionDetail] = useState<VideoSelectionDetail | null>(null);
  const [selectionLoading, setSelectionLoading] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    selections,
    loading: selectionsLoading,
    error: selectionsError,
    refresh,
    getSelection,
  } = useVideoSelections();

  const handleSelectionChange = useCallback(
    async (value: string) => {
      setSelectionId(value);
      setSelectionDetail(null);
      setSelectionError(null);
      setFormError(null);

      if (!value) {
        return;
      }

      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        return;
      }

      setSelectionLoading(true);
      try {
        const detail = await getSelection(parsed);
        setSelectionDetail(detail);
        setFormError(null);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudo obtener el detalle de la seleccion";
        setSelectionError(message);
        setSelectionDetail(null);
      } finally {
        setSelectionLoading(false);
      }
    },
    [getSelection]
  );

  useEffect(() => {
    if (!initialSelectionId) {
      return;
    }
    (async () => {
      await handleSelectionChange(String(initialSelectionId));
      onSelectionApplied?.();
    })();
  }, [initialSelectionId, handleSelectionChange, onSelectionApplied]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectionDetail || selectionLoading) {
      setFormError("Selecciona una referencia manual de Youtube antes de ejecutar el pipeline.");
      return;
    }
    const payload: RunExecutionRequest = {
      topic: selectionDetail.topic,
      max_results: selectionDetail.video_count,
      comments_per_video: commentsPerVideo,
      export: true,
      selection_id: selectionDetail.id,
    };
    await onSubmit(payload);
  };

  const inputClasses =
    "rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-accent focus:outline-none";
  const labelClasses = "text-xs font-semibold uppercase tracking-wide text-slate-400";

  return (
    <form className="glass-panel spacious flex h-full flex-col gap-6" onSubmit={handleSubmit}>
      <div className="space-y-1">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-500">Brief</p>
        <h2 className="text-3xl font-semibold text-white">Nuevo briefing</h2>
        <p className="muted-text">
          Vincula la seleccion aprobada desde Youtube y define cuantos comentarios extraera cada video.
        </p>
      </div>
      <div className="layout-grid gap-5">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div className="flex flex-col gap-3">
            <label className={labelClasses} htmlFor="selectionId">
              Seleccion manual (obligatoria)
            </label>
            <select
              id="selectionId"
              value={selectionId}
              onChange={(event) => handleSelectionChange(event.target.value)}
              className={`${inputClasses} w-full`}
              disabled={selectionsLoading || selectionLoading}
            >
              <option value="">Selecciona una lista guardada</option>
              {selections.map((selection) => (
                <option key={selection.id} value={selection.id}>
                  #{selection.id} - {selection.topic}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={refresh} disabled={selectionsLoading} className="btn-secondary">
                {selectionsLoading ? "Actualizando..." : "Refrescar"}
              </button>
              {onNavigateToYoutube && (
                <button type="button" className="btn-primary" onClick={onNavigateToYoutube}>
                  Ir a pestana Youtube
                </button>
              )}
            </div>
          </div>
          {selectionDetail && !selectionLoading && (
            <div className="rounded-2xl border border-accent/30 bg-accent/10 p-4 text-sm text-white shadow-panel">
              <p className="font-semibold">Seleccion #{selectionDetail.id}</p>
              <p className="text-slate-200">
                {selectionDetail.video_count} videos &bull; {selectionDetail.topic}
              </p>
            </div>
          )}
          {selectionLoading && <p className="muted-text">Cargando detalles de la seleccion...</p>}
          {selectionError && (
            <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">
              {selectionError}
            </p>
          )}
          {selectionsError && (
            <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">
              {selectionsError}
            </p>
          )}
          {formError && (
            <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">
              {formError}
            </p>
          )}
          {!selectionDetail && !selectionLoading && onNavigateToYoutube && (
            <p className="muted-text">
              Guarda una seleccion manual en la pestana Youtube y aplicala aqui para habilitar el pipeline.
            </p>
          )}
        </div>
        <div className="col-span-12 space-y-4 lg:col-span-4">
          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
            <label className={labelClasses} htmlFor="commentsPerVideo">
              Comentarios por video
            </label>
            <input
              id="commentsPerVideo"
              name="commentsPerVideo"
              type="number"
              min={1}
              max={50}
              value={commentsPerVideo}
              onChange={(event) => setCommentsPerVideo(Number(event.target.value))}
              className={inputClasses}
            />
            <p className="text-xs text-slate-400">Ajusta segun la profundidad que necesites analizar.</p>
          </div>
          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Resumen de la seleccion
            </p>
            <p className="text-sm text-white">
              Videos: {selectionDetail ? selectionDetail.video_count : "-"}
            </p>
            <p className="text-sm text-white">
              ID: {selectionDetail ? `#${selectionDetail.id}` : "N/A"}
            </p>
            <p className="text-xs text-slate-400">
              {selectionDetail ? selectionDetail.topic : "Selecciona una lista manual primero."}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={loading || selectionLoading || !selectionDetail}
          className="btn-primary"
        >
          {loading ? "Procesando..." : "Generar briefing"}
        </button>
      </div>
    </form>
  );
}
