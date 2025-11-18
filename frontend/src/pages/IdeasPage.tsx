import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { IdeasTable } from "../components/IdeasTable";
import { IdeaDetailPanel } from "../components/IdeaDetailPanel";
import { useIdeas } from "../state/useIdeas";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export function IdeasPage() {
  const {
    ideas,
    listLoading,
    detailLoading,
    listError,
    detailError,
    selectedId,
    selectedIdea,
    hasNextPage,
    hasPreviousPage,
    currentPage,
    limit,
    briefId,
    refresh,
    selectIdea,
    clearSelection,
    nextPage,
    previousPage,
    setPageSize,
    setBriefFilter,
  } = useIdeas();

  const [briefInput, setBriefInput] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setBriefInput(briefId != null ? String(briefId) : "");
  }, [briefId]);

  const pageSizeOptions = useMemo(() => {
    if (PAGE_SIZE_OPTIONS.includes(limit)) {
      return PAGE_SIZE_OPTIONS;
    }
    return [...PAGE_SIZE_OPTIONS, limit].sort((a, b) => a - b);
  }, [limit]);

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError(null);

    const trimmed = briefInput.trim();
    if (!trimmed) {
      setBriefFilter(null);
      return;
    }

    const parsed = Number(trimmed);

    if (!Number.isInteger(parsed) || parsed < 0) {
      setLocalError("Ingresa un ID de brief valido (entero positivo).");
      return;
    }

    setBriefFilter(parsed);
  };

  const handleClearFilters = () => {
    setBriefInput("");
    setLocalError(null);
    setBriefFilter(null);
  };

  const handlePageSizeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const newSize = Number(event.target.value);
    setPageSize(newSize);
  };

  return (
    <div className="page-shell flex flex-col gap-8">
      <section className="layout-grid items-start gap-6">
        <div className="col-span-12 space-y-3 lg:col-span-7">
          <p className="text-sm uppercase tracking-[0.2em] text-accent">Ideas</p>
          <h1 className="text-4xl font-semibold text-white">Catalogo de ideas</h1>
          <p className="text-base text-slate-300">
            Explora las ideas generadas por los diferentes briefs, filtra por identificadores y revisa el
            detalle completo de cada propuesta sin abandonar el flujo principal.
          </p>
        </div>
        <div className="col-span-12 grid gap-4 sm:grid-cols-3 lg:col-span-5">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Ideas cargadas</p>
            <p className="text-3xl font-semibold text-white">{ideas.length}</p>
            <p className="text-xs text-slate-400">Pagina {currentPage + 1}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Seleccion activa</p>
            <p className="text-3xl font-semibold text-white">
              {selectedId != null ? `#${selectedId}` : "Ninguna"}
            </p>
            <p className="text-xs text-slate-400">Actualiza la tabla para elegir otra.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Resultados por pagina</p>
            <p className="text-3xl font-semibold text-white">{limit}</p>
            <p className="text-xs text-slate-400">Ajusta en el panel de filtros.</p>
          </div>
        </div>
      </section>

      <section className="glass-panel spacious space-y-6">
        <form className="layout-grid gap-4" onSubmit={handleFilterSubmit}>
          <div className="col-span-12 flex flex-col gap-2 md:col-span-4">
            <label
              className="text-xs font-semibold uppercase tracking-wide text-slate-400"
              htmlFor="brief-id-input"
            >
              ID de brief (opcional)
            </label>
            <input
              id="brief-id-input"
              name="brief_id"
              value={briefInput}
              onChange={(event) => setBriefInput(event.target.value)}
              placeholder="Ej. 42"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-accent focus:outline-none"
            />
          </div>
          <div className="col-span-6 flex flex-col gap-2 md:col-span-3">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-400" htmlFor="page-size">
              Resultados por pagina
            </label>
            <select
              id="page-size"
              value={limit}
              onChange={handlePageSizeChange}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white focus:border-accent focus:outline-none"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-12 flex flex-wrap justify-end gap-3 md:col-span-5">
            <button type="submit" disabled={listLoading} className="btn-primary">
              Aplicar filtros
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={listLoading}
              className="btn-secondary"
            >
              Limpiar
            </button>
          </div>
        </form>
        {localError && (
          <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
            {localError}
          </p>
        )}
      </section>

      <div className="layout-grid gap-6">
        <div className="glass-panel spacious col-span-12 space-y-4 xl:col-span-8 2xl:col-span-9">
          <div>
            <h2 className="text-2xl font-semibold text-white">Ideas disponibles</h2>
            <p className="muted-text">Selecciona una fila para ver el detalle completo.</p>
          </div>
          <IdeasTable
            ideas={ideas}
            loading={listLoading}
            error={listError}
            selectedId={selectedId}
            currentPage={currentPage}
            limit={limit}
            hasNextPage={hasNextPage}
            hasPreviousPage={hasPreviousPage}
            onSelect={selectIdea}
            onNextPage={nextPage}
            onPreviousPage={previousPage}
            onRefresh={refresh}
          />
        </div>
        <div className="col-span-12 xl:col-span-4 2xl:col-span-3">
          <IdeaDetailPanel
            idea={selectedIdea}
            loading={detailLoading}
            error={detailError}
            onClear={clearSelection}
            className="xl:sticky xl:top-28 xl:max-h-[80vh] xl:overflow-y-auto"
          />
        </div>
      </div>
    </div>
  );
}
