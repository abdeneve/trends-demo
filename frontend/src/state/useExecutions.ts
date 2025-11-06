import { useCallback, useEffect, useState } from "react";
import {
  Execution,
  RunExecutionRequest,
  RunExecutionResponse,
} from "../types/execution";
import { fetchExecutions, triggerExecution } from "../api/executions";

export function useExecutions() {
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [latest, setLatest] = useState<RunExecutionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshExecutions = useCallback(async () => {
    try {
      const data = await fetchExecutions();
      setExecutions(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "No se pudo cargar ejecuciones";
      setError(message);
    }
  }, []);

  useEffect(() => {
    refreshExecutions();
  }, [refreshExecutions]);

  const runExecution = useCallback(
    async (payload: RunExecutionRequest) => {
      setLoading(true);
      setError(null);
      try {
        const response = await triggerExecution(payload);
        setLatest(response);
        await refreshExecutions();
        return response;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudo iniciar la ejecución";
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [refreshExecutions]
  );

  return {
    executions,
    latest,
    loading,
    error,
    runExecution,
    refreshExecutions,
  };
}

