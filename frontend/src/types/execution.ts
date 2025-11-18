export type ExecutionStatus = "pending" | "running" | "completed" | "failed";

export interface AudienceSignals {
  pains: string[];
  hooks: string[];
  top_formats: string[];
  intents?: string[];
  objections?: string[];
}

export interface Idea {
  title: string;
  hook: string;
  key_points: string[];
  cta: string;
  tags: string[];
  thumbnail_prompt: string;
  angle?: string | null;
  novelty: number;
  feasibility: number;
  estimated_ctr?: number | null;
  production_time_minutes?: number | null;
}

export interface Brief {
  id: number;
  topic: string;
  generated_at: string;
  seed_signals: AudienceSignals;
  ideas: Idea[];
}

export interface Execution {
  id: number;
  topic: string;
  status: ExecutionStatus;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
  finished_at?: string | null;
  error?: string | null;
  selection_id?: number | null;
}

export interface RunExecutionRequest {
  topic: string;
  selection_id: number;
  max_results?: number;
  comments_per_video?: number;
  export?: boolean;
}

export interface RunExecutionResponse {
  execution_id: number;
  status: ExecutionStatus;
  brief: Brief;
  markdown_path?: string | null;
  csv_path?: string | null;
  selection_id?: number | null;
}

