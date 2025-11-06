export interface IdeaSummary {
  id: number;
  brief_id: number;
  title: string;
  hook: string;
  tags: string[];
  novelty: number;
  feasibility: number;
  estimated_ctr?: number | null;
  production_time_minutes?: number | null;
}

export interface IdeaDetail extends IdeaSummary {
  key_points: string[];
  cta: string;
  thumbnail_prompt: string;
  angle?: string | null;
  source_videos?: string[] | null;
  evidence?: string[] | null;
}
