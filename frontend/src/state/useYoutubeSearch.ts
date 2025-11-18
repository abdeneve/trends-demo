import { useCallback, useMemo, useState } from "react";
import { searchVideos } from "../api/youtube";
import { YouTubeOrder, YouTubeVideoResult } from "../types/youtube";

export interface SearchFilters {
  topic: string;
  max_results: number;
  order: YouTubeOrder;
  language?: string;
}

export function useYoutubeSearch(maxSelectable = 24) {
  const [results, setResults] = useState<YouTubeVideoResult[]>([]);
  const [selected, setSelected] = useState<YouTubeVideoResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (filters: SearchFilters) => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchVideos(filters);
      setResults(data);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo completar la búsqueda en YouTube";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const selectedIds = useMemo(
    () => new Set(selected.map((video) => video.video_id)),
    [selected]
  );

  const toggleSelection = useCallback(
    (video: YouTubeVideoResult) => {
      setSelected((prev) => {
        const exists = prev.find((item) => item.video_id === video.video_id);
        if (exists) {
          return prev.filter((item) => item.video_id !== video.video_id);
        }
        if (prev.length >= maxSelectable) {
          return prev;
        }
        return [...prev, video];
      });
    },
    [maxSelectable]
  );

  const removeSelection = useCallback((videoId: string) => {
    setSelected((prev) => prev.filter((video) => video.video_id !== videoId));
  }, []);

  const moveSelection = useCallback((videoId: string, direction: "up" | "down") => {
    setSelected((prev) => {
      const next = [...prev];
      const index = next.findIndex((video) => video.video_id === videoId);
      if (index === -1) {
        return prev;
      }
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (swapIndex < 0 || swapIndex >= next.length) {
        return prev;
      }
      const [removed] = next.splice(index, 1);
      next.splice(swapIndex, 0, removed);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelected([]);
  }, []);

  return {
    results,
    selected,
    selectedIds,
    loading,
    error,
    search,
    toggleSelection,
    removeSelection,
    moveSelection,
    clearSelection,
    maxSelectable,
    setError,
  };
}
