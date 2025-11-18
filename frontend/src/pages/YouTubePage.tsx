import { useState } from "react";
import { YouTubeSearchForm } from "../components/YouTubeSearchForm";
import { YouTubeVideoCard } from "../components/YouTubeVideoCard";
import { SelectionPanel } from "../components/SelectionPanel";
import { createSelection } from "../api/youtube";
import { useYoutubeSearch, SearchFilters } from "../state/useYoutubeSearch";
import { VideoSelectionDetail } from "../types/youtube";

interface YouTubePageProps {
  onNavigateToPipeline?: (selectionId?: number) => void;
}

const INITIAL_FILTERS: SearchFilters = {
  topic: "",
  max_results: 12,
  order: "relevance",
  language: undefined,
};

export function YouTubePage({ onNavigateToPipeline }: YouTubePageProps) {
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const {
    results,
    selected,
    selectedIds,
    loading,
    error,
    search,
    toggleSelection,
    removeSelection,
    moveSelection,
    clearSelection,
    maxSelectable,
    setError,
  } = useYoutubeSearch(24);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedSelection, setSavedSelection] = useState<VideoSelectionDetail | null>(null);

  const handleSearch = async () => {
    await search(filters);
  };

  const handleSaveSelection = async (label?: string) => {
    if (selected.length === 0) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSavedSelection(null);
    try {
      const payloadTopic = filters.topic || "Seleccion manual";
      const response = await createSelection({
        topic: payloadTopic,
        label,
        videos: selected,
      });
      setSavedSelection(response);
      clearSelection();
      if (setError) {
        setError(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "No se pudo guardar la seleccion";
      setSaveError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleUseInPipeline = (selectionId: number) => {
    if (onNavigateToPipeline) {
      onNavigateToPipeline(selectionId);
    }
  };

  const totalResults = results.length;
  const selectedCount = selected.length;
  const remainingSlots = Math.max(maxSelectable - selectedCount, 0);
  const summaryItems = [
    { label: "Resultados", value: totalResults },
    { label: "Seleccionados", value: `${selectedCount}/${maxSelectable}` },
    { label: "Slots libres", value: remainingSlots },
  ];
  const metrics = [
    {
      label: "Seleccion activa",
      value: selectedCount,
      helper: `de ${maxSelectable} videos manuales`,
    },
    {
      label: "Slots disponibles",
      value: remainingSlots,
      helper: "para completar la lista",
    },
    {
      label: "Ultimo guardado",
      value: savedSelection ? `#${savedSelection.id}` : "N/A",
      helper: savedSelection ? savedSelection.topic : "Aun sin guardar",
    },
  ];

  return (
    <div className="page-shell flex flex-col gap-8">
      <section className="layout-grid items-start gap-6">
        <div className="col-span-12 space-y-3 lg:col-span-7">
          <p className="text-sm uppercase tracking-[0.2em] text-accent">Youtube</p>
          <h1 className="text-4xl font-semibold text-white">Youtube workspace</h1>
          <p className="text-base text-slate-300">
            Busca videos con la API oficial y define manualmente que referencias alimentaran el pipeline
            multi-agente. Aprovecha el viewport completo para filtrar, priorizar y guardar selecciones.
          </p>
        </div>
        <div className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-5">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {metric.label}
              </p>
              <p className="text-3xl font-semibold text-white">{metric.value}</p>
              <p className="text-xs text-slate-400">{metric.helper}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="glass-panel spacious space-y-6">
        <YouTubeSearchForm
          values={filters}
          onChange={(next) => {
            setFilters(next);
            if (error) {
              setError?.(null);
            }
          }}
          onSubmit={handleSearch}
          loading={loading}
        />
        {error && (
          <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}
      </section>

      <section className="glass-panel dense flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className="flex items-baseline gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {item.label}
              </span>
              <span className="text-lg font-semibold text-white">{item.value}</span>
            </div>
          ))}
        </div>
        {savedSelection && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => handleUseInPipeline(savedSelection.id)}
          >
            Usar seleccion #{savedSelection.id} en pipeline
          </button>
        )}
      </section>

      <div className="layout-grid items-start">
        <section className="glass-panel spacious col-span-12 space-y-6 lg:col-span-8 2xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-2xl font-semibold text-white">Resultados</h2>
              <p className="muted-text">
                Selecciona hasta {maxSelectable} videos para construir una referencia.
              </p>
            </div>
            {results.length > 0 && (
              <span className="text-sm text-slate-400">
                {selected.length}/{maxSelectable} elegidos
              </span>
            )}
          </div>
          {loading && <p className="muted-text">Buscando videos...</p>}
          {!loading && results.length === 0 && (
            <p className="muted-text">
              Ingresa un tema y ejecuta la busqueda para comenzar a seleccionar.
            </p>
          )}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {results.map((video) => (
              <YouTubeVideoCard
                key={video.video_id}
                video={video}
                selected={selectedIds.has(video.video_id)}
                onToggle={toggleSelection}
              />
            ))}
          </div>
        </section>

        <div className="col-span-12 lg:col-span-4 2xl:col-span-3">
          <SelectionPanel
            selected={selected}
            maxSelectable={maxSelectable}
            onRemove={removeSelection}
            onMove={moveSelection}
            onClear={clearSelection}
            onSave={handleSaveSelection}
            saving={saving}
            saveError={saveError}
            savedSelection={savedSelection}
            onUseSelection={savedSelection ? handleUseInPipeline : undefined}
            className="lg:sticky lg:top-24 lg:max-h-[80vh] lg:overflow-y-auto"
          />
        </div>
      </div>
    </div>
  );
}
