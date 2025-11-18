export type YouTubeOrder = "relevance" | "date" | "viewCount";

export interface YouTubeVideoResult {
  video_id: string;
  title: string;
  channel_id?: string | null;
  channel_title?: string | null;
  url: string;
  thumbnail_url?: string | null;
  description?: string | null;
  view_count?: number | null;
  published_at?: string | null;
  duration_seconds?: number | null;
  lang?: string | null;
  relevance_score?: number | null;
}

export interface VideoSelectionSummary {
  id: number;
  topic: string;
  label?: string | null;
  created_at: string;
  video_count: number;
}

export interface VideoSelectionDetail extends VideoSelectionSummary {
  videos: YouTubeVideoResult[];
}
