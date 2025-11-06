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
      setLocalError("Ingresa un ID de brief válido (entero positivo).");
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
    <div className="container">
      <header style={{ marginBottom: "2rem" }}>
        <h1>Catálogo de ideas</h1>
        <p>
          Explora las ideas generadas por los diferentes briefs, filtra por
          identificadores y revisa el detalle completo de cada propuesta.
        </p>
      </header>

      <div className="panel">
        <form className="filters" onSubmit={handleFilterSubmit}>
          <div className="field">
            <label htmlFor="brief-id-input">ID de brief (opcional)</label>
            <input
              id="brief-id-input"
              name="brief_id"
              value={briefInput}
              onChange={(event) => setBriefInput(event.target.value)}
              placeholder="Ej. 42"
            />
          </div>
          <div className="field">
            <label htmlFor="page-size">Resultados por página</label>
            <select
              id="page-size"
              value={limit}
              onChange={handlePageSizeChange}
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div className="filters-actions">
            <button type="submit" disabled={listLoading}>
              Aplicar filtros
            </button>
            <button type="button" onClick={handleClearFilters} disabled={listLoading}>
              Limpiar
            </button>
          </div>
        </form>
        {localError && <p className="error">{localError}</p>}
      </div>

      <div className="grid two-columns idea-layout">
        <div className="panel">
          <h2>Ideas disponibles</h2>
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
        <IdeaDetailPanel
          idea={selectedIdea}
          loading={detailLoading}
          error={detailError}
          onClear={clearSelection}
        />
      </div>
    </div>
  );
}
