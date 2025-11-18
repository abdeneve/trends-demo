import { Execution, RunExecutionResponse } from "../types/execution";

interface ExecutionListProps {
  executions: Execution[];
  loading?: boolean;
  onRefresh?: () => void;
  latest?: RunExecutionResponse | null;
  className?: string;
}

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  running: "En progreso",
  completed: "Completado",
  failed: "Fallido",
};

function formatDurationMinutes(execution: Execution) {
  if (!execution.started_at || !execution.finished_at) {
    return "-";
  }
  const diffMs = new Date(execution.finished_at).getTime() - new Date(execution.started_at).getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "-";
  }
  const minutes = diffMs / 60000;
  if (minutes < 1) {
    return `${Math.round(diffMs / 1000)}s`;
  }
  return `${minutes.toFixed(1)}m`;
}

export function ExecutionList({ executions, loading, onRefresh, latest, className }: ExecutionListProps) {
  const containerClasses = ["glass-panel", "spacious", "space-y-6", className ?? ""].join(" ").trim();
  return (
    <div className={containerClasses}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-white">Historial de ejecuciones</h2>
          <p className="muted-text">Consulta el estado de cada corrida del pipeline.</p>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading} className="btn-secondary">
          Actualizar
        </button>
      </div>
      {executions.length === 0 ? (
        <p className="muted-text">No hay ejecuciones registradas todavia.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="max-h-[70vh] overflow-y-auto rounded-2xl border border-white/5">
            <table className="min-w-full divide-y divide-white/10 text-sm">
              <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-left">Ejecucion</th>
                  <th className="px-4 py-3 text-left">Seleccion</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-left">Duracion</th>
                  <th className="px-4 py-3 text-left">Actualizada</th>
                  <th className="px-4 py-3 text-left">Archivos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {executions.map((execution) => {
                  const isLatest = latest?.execution_id === execution.id;
                  const csv = isLatest ? latest?.csv_path : null;
                  const markdown = isLatest ? latest?.markdown_path : null;
                  return (
                    <tr key={execution.id} className="hover:bg-white/5">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">#{execution.id}</p>
                        <p className="text-xs text-slate-400">{execution.topic}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {execution.selection_id ? `#${execution.selection_id}` : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className={`status-chip ${execution.status}`}>
                            {statusLabels[execution.status] || execution.status}
                          </span>
                          {execution.error && (
                            <span className="text-xs text-danger">{execution.error}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{formatDurationMinutes(execution)}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(execution.updated_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        {csv || markdown ? (
                          <div className="flex flex-wrap gap-2">
                            {markdown && (
                              <a
                                href={markdown}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                Markdown
                              </a>
                            )}
                            {csv && (
                              <a
                                href={csv}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary px-3 py-1 text-xs"
                              >
                                CSV
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-slate-500">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
