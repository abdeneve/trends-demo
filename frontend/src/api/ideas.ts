import { request } from "./client";
import { IdeaDetail, IdeaSummary } from "../types/idea";

export interface FetchIdeasParams {
  briefId?: number | null;
  limit?: number;
  offset?: number;
}

export async function fetchIdeas(
  params: FetchIdeasParams = {}
): Promise<IdeaSummary[]> {
  const searchParams = new URLSearchParams();

  if (params.briefId != null) {
    searchParams.set("brief_id", params.briefId.toString());
  }

  if (typeof params.limit === "number") {
    searchParams.set("limit", params.limit.toString());
  }

  if (typeof params.offset === "number") {
    searchParams.set("offset", params.offset.toString());
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/ideas?${queryString}` : "/ideas";

  return request<IdeaSummary[]>(path);
}

export async function fetchIdea(ideaId: number): Promise<IdeaDetail> {
  return request<IdeaDetail>(`/ideas/${ideaId}`);
}
