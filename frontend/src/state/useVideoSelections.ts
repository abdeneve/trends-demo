import { useCallback, useEffect, useState } from "react";
import { getSelection, listSelections } from "../api/youtube";
import {
  VideoSelectionDetail,
  VideoSelectionSummary,
} from "../types/youtube";

export function useVideoSelections(limit = 10) {
  const [selections, setSelections] = useState<VideoSelectionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listSelections(limit);
      setSelections(data);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo cargar el historial de selecciones";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const getSelectionDetail = useCallback(
    async (selectionId: number): Promise<VideoSelectionDetail> => {
      return getSelection(selectionId);
    },
    []
  );

  return {
    selections,
    loading,
    error,
    refresh,
    getSelection: getSelectionDetail,
  };
}
