import { Execution } from "../types/execution";

interface ExecutionListProps {
  executions: Execution[];
  loading?: boolean;
  onRefresh?: () => void;
}

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  running: "En progreso",
  completed: "Completado",
  failed: "Fallido",
};

export function ExecutionList({
  executions,
  loading,
  onRefresh,
}: ExecutionListProps) {
  return (
    <div className="panel">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "1rem",
        }}
      >
        <h2>Historial de ejecuciones</h2>
        <button type="button" onClick={onRefresh} disabled={loading}>
          Actualizar
        </button>
      </div>
      {executions.length === 0 ? (
        <p>No hay ejecuciones registradas todavía.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Tema</th>
              <th>Estado</th>
              <th>Creada</th>
              <th>Finalizada</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {executions.map((execution) => (
              <tr key={execution.id}>
                <td>{execution.id}</td>
                <td>{execution.topic}</td>
                <td>
                  <span className={`status-chip ${execution.status}`}>
                    {statusLabels[execution.status] || execution.status}
                  </span>
                </td>
                <td>{new Date(execution.created_at).toLocaleString()}</td>
                <td>
                  {execution.finished_at
                    ? new Date(execution.finished_at).toLocaleString()
                    : "—"}
                </td>
                <td>{execution.error || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

