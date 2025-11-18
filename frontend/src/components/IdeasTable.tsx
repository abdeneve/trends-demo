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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-slate-300">
        <span>
          Pagina {currentPage + 1} - Max. {limit} resultados
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onPreviousPage}
            disabled={loading || !hasPreviousPage}
            className="btn-secondary"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={onNextPage}
            disabled={loading || !hasNextPage}
            className="btn-secondary"
          >
            Siguiente
          </button>
          <button type="button" onClick={onRefresh} disabled={loading} className="btn-ghost">
            Recargar
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/5">
        <table className="min-w-[1000px] divide-y divide-white/10 text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Idea</th>
              <th className="px-4 py-3 text-left">Brief</th>
              <th className="px-4 py-3 text-left">Hook</th>
              <th className="px-4 py-3 text-left">Tags</th>
              <th className="px-4 py-3 text-left">Novelty</th>
              <th className="px-4 py-3 text-left">Feasibility</th>
              <th className="px-4 py-3 text-left">CTR</th>
              <th className="px-4 py-3 text-left">Tiempo (min)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {ideas.map((idea) => {
              const isSelected = idea.id === selectedId;
              return (
                <tr
                  key={idea.id}
                  className={`cursor-pointer transition hover:bg-white/5 ${
                    isSelected ? "border-l-4 border-accent bg-accent/10" : ""
                  }`}
                  onClick={() => {
                    if (!loading) {
                      onSelect(idea.id);
                    }
                  }}
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">#{idea.id}</p>
                    <p className="text-sm text-slate-300">{idea.title}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-300">#{idea.brief_id}</td>
                  <td className="px-4 py-3">{idea.hook}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {idea.tags.slice(0, 2).map((tag) => (
                        <span className="tag-chip" key={`${idea.id}-${tag}`}>
                          {tag}
                        </span>
                      ))}
                      {idea.tags.length > 2 && (
                        <span className="text-xs text-slate-400">
                          +{idea.tags.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">{idea.novelty.toFixed(2)}</td>
                  <td className="px-4 py-3">{idea.feasibility.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    {idea.estimated_ctr != null ? `${(idea.estimated_ctr * 100).toFixed(1)}%` : "-"}
                  </td>
                  <td className="px-4 py-3">
                    {idea.production_time_minutes != null ? idea.production_time_minutes : "-"}
                  </td>
                </tr>
              );
            })}
            {!loading && ideas.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-slate-400" colSpan={7}>
                  No hay ideas para mostrar con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {loading && <p className="muted-text">Cargando ideas...</p>}
      {error && !loading && (
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
