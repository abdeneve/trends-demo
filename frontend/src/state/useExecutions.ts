import { useCallback, useEffect, useState } from "react";
import {
  Execution,
  RunExecutionRequest,
  RunExecutionResponse,
} from "../types/execution";
import { fetchExecutions, triggerExecution } from "../api/executions";

function normalizeExecutionError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "No se pudo iniciar la ejecucion";
  }
  let message = error.message || "";
  try {
    const parsed = JSON.parse(message);
    if (parsed && typeof parsed.detail === "string") {
      message = parsed.detail;
    }
  } catch {
    // ignore malformed JSON
  }
  if (/selection not found/i.test(message)) {
    return "La seleccion asociada ya no existe. Guarda una nueva seleccion desde la pestana Youtube.";
  }
  if (/selection has no videos/i.test(message)) {
    return "La seleccion elegida no tiene videos. Refresca la lista manual antes de ejecutar.";
  }
  return message || "No se pudo iniciar la ejecucion";
}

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
        const message = normalizeExecutionError(err);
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

