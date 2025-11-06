import { IdeaSummary } from "../types/idea";

interface IdeasTableProps {
  ideas: IdeaSummary[];
  loading: boolean;
  error: string | null;
  selectedId: number | null;
  currentPage: number;
  limit: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  onSelect: (ideaId: number) => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  onRefresh: () => void;
}

export function IdeasTable({
  ideas,
  loading,
  error,
  selectedId,
  currentPage,
  limit,
  hasNextPage,
  hasPreviousPage,
  onSelect,
  onNextPage,
  onPreviousPage,
  onRefresh,
}: IdeasTableProps) {
  return (
    <div>
      <div className="table-status">
        <span>
          Página {currentPage + 1} · Máx. {limit} resultados
        </span>
        <div className="table-actions">
          <button
            type="button"
            onClick={onPreviousPage}
            disabled={loading || !hasPreviousPage}
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={onNextPage}
            disabled={loading || !hasNextPage}
          >
            Siguiente
          </button>
          <button type="button" onClick={onRefresh} disabled={loading}>
            Recargar
          </button>
        </div>
      </div>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Título</th>
              <th>Hook</th>
              <th>Tags</th>
              <th>Novelty</th>
              <th>Feasibility</th>
              <th>CTR</th>
              <th>Tiempo (min)</th>
            </tr>
          </thead>
          <tbody>
            {ideas.map((idea) => {
              const isSelected = idea.id === selectedId;
              return (
                <tr
                  key={idea.id}
                  className={`table-row${isSelected ? " selected" : ""}`}
                  onClick={() => {
                    if (!loading) {
                      onSelect(idea.id);
                    }
                  }}
                >
                  <td>{idea.id}</td>
                  <td>{idea.title}</td>
                  <td>{idea.hook}</td>
                  <td>{idea.tags.join(", ") || "—"}</td>
                  <td>{idea.novelty.toFixed(2)}</td>
                  <td>{idea.feasibility.toFixed(2)}</td>
                  <td>
                    {idea.estimated_ctr != null
                      ? `${(idea.estimated_ctr * 100).toFixed(1)}%`
                      : "—"}
                  </td>
                  <td>
                    {idea.production_time_minutes != null
                      ? idea.production_time_minutes
                      : "—"}
                  </td>
                </tr>
              );
            })}
            {!loading && ideas.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "1.5rem" }}>
                  No hay ideas para mostrar con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {loading && <p style={{ marginTop: "0.75rem" }}>Cargando ideas...</p>}
      {error && !loading && (
        <p className="error" style={{ marginTop: "0.75rem" }}>
          {error}
        </p>
      )}
    </div>
  );
}
