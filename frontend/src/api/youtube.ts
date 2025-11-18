import { request } from "./client";
import {
  VideoSelectionDetail,
  VideoSelectionSummary,
  YouTubeOrder,
  YouTubeVideoResult,
} from "../types/youtube";

export interface SearchVideosParams {
  topic: string;
  max_results?: number;
  order?: YouTubeOrder;
  language?: string;
}

export async function searchVideos(
  params: SearchVideosParams
): Promise<YouTubeVideoResult[]> {
  const searchParams = new URLSearchParams();
  searchParams.set("topic", params.topic);
  if (params.max_results != null) {
    searchParams.set("max_results", String(params.max_results));
  }
  if (params.order) {
    searchParams.set("order", params.order);
  }
  if (params.language) {
    searchParams.set("language", params.language);
  }
  return request<YouTubeVideoResult[]>(
    `/youtube/search?${searchParams.toString()}`
  );
}

export interface CreateSelectionPayload {
  topic: string;
  label?: string;
  videos: YouTubeVideoResult[];
}

export async function createSelection(
  payload: CreateSelectionPayload
): Promise<VideoSelectionDetail> {
  return request<VideoSelectionDetail>("/youtube/selections", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listSelections(
  limit = 10
): Promise<VideoSelectionSummary[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  return request<VideoSelectionSummary[]>(
    `/youtube/selections?${params.toString()}`
  );
}

export async function getSelection(
  selectionId: number
): Promise<VideoSelectionDetail> {
  return request<VideoSelectionDetail>(`/youtube/selections/${selectionId}`);
}
