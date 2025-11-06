import { useCallback, useEffect, useState } from "react";
import { fetchIdea, fetchIdeas } from "../api/ideas";
import { IdeaDetail, IdeaSummary } from "../types/idea";

interface IdeaFilters {
  briefId?: number;
  limit: number;
  offset: number;
}

function formatError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export interface UseIdeasResult {
  ideas: IdeaSummary[];
  listLoading: boolean;
  detailLoading: boolean;
  listError: string | null;
  detailError: string | null;
  selectedId: number | null;
  selectedIdea: IdeaDetail | null;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  currentPage: number;
  limit: number;
  briefId?: number;
  refresh: () => void;
  selectIdea: (ideaId: number) => Promise<void>;
  clearSelection: () => void;
  nextPage: () => void;
  previousPage: () => void;
  setPageSize: (size: number) => void;
  setBriefFilter: (briefId: number | null) => void;
}

export function useIdeas(defaultLimit = 20): UseIdeasResult {
  const [filters, setFilters] = useState<IdeaFilters>({
    limit: defaultLimit,
    offset: 0,
  });
  const [ideas, setIdeas] = useState<IdeaSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedIdea, setSelectedIdea] = useState<IdeaDetail | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [lastBatchSize, setLastBatchSize] = useState(0);

  const loadIdeas = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const data = await fetchIdeas({
        briefId: filters.briefId,
        limit: filters.limit,
        offset: filters.offset,
      });
      setIdeas(data);
      setLastBatchSize(data.length);

      if (selectedId && !data.some((idea) => idea.id === selectedId)) {
        setSelectedId(null);
        setSelectedIdea(null);
      }
    } catch (error) {
      setListError(formatError(error, "No se pudieron cargar las ideas."));
      setIdeas([]);
      setLastBatchSize(0);
    } finally {
      setListLoading(false);
    }
  }, [filters, selectedId]);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas, reloadToken]);

  const refresh = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  const selectIdea = useCallback(
    async (ideaId: number) => {
      if (ideaId === selectedId && selectedIdea) {
        return;
      }
      setSelectedId(ideaId);
      setDetailLoading(true);
      setDetailError(null);
      try {
        const detail = await fetchIdea(ideaId);
        setSelectedIdea(detail);
      } catch (error) {
        setDetailError(
          formatError(error, "No se pudo cargar el detalle de la idea.")
        );
        setSelectedIdea(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [selectedId, selectedIdea]
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setSelectedIdea(null);
    setDetailError(null);
  }, []);

  const nextPage = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      offset: prev.offset + prev.limit,
    }));
  }, []);

  const previousPage = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      offset: Math.max(0, prev.offset - prev.limit),
    }));
  }, []);

  const setPageSize = useCallback((size: number) => {
    setFilters((prev) => ({
      ...prev,
      limit: size,
      offset: 0,
    }));
  }, []);

  const setBriefFilter = useCallback((briefId: number | null) => {
    setFilters((prev) => ({
      ...prev,
      briefId: briefId ?? undefined,
      offset: 0,
    }));
  }, []);

  const hasPreviousPage = filters.offset > 0;
  const hasNextPage =
    !listLoading && !listError && lastBatchSize === filters.limit;
  const currentPage = Math.floor(filters.offset / filters.limit);

  return {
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
    limit: filters.limit,
    briefId: filters.briefId,
    refresh,
    selectIdea,
    clearSelection,
    nextPage,
    previousPage,
    setPageSize,
    setBriefFilter,
  };
}
