import { useCallback } from "react";
import { ExecutionForm } from "../components/ExecutionForm";
import { ExecutionList } from "../components/ExecutionList";
import { BriefView } from "../components/BriefView";
import { useExecutions } from "../state/useExecutions";
import { RunExecutionRequest } from "../types/execution";

export function HomePage() {
  const { executions, latest, loading, error, runExecution, refreshExecutions } =
    useExecutions();

  const handleSubmit = useCallback(
    async (payload: RunExecutionRequest) => {
      try {
        await runExecution(payload);
      } catch {
        // Error state is managed inside the hook
      }
    },
    [runExecution]
  );

  return (
    <div className="container">
      <header style={{ marginBottom: "2rem" }}>
        <h1>Trends Orchestrator</h1>
        <p>
          Genera briefings de contenido y consulta el historial de ejecuciones
          del pipeline multi-agente.
        </p>
      </header>
      <ExecutionForm loading={loading} onSubmit={handleSubmit} />
      {error && <p className="error">{error}</p>}
      <BriefView
        brief={latest?.brief ?? null}
        markdownPath={latest?.markdown_path}
        csvPath={latest?.csv_path}
      />
      <ExecutionList
        executions={executions}
        loading={loading}
        onRefresh={refreshExecutions}
      />
    </div>
  );
}

