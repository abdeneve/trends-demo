import { request } from "./client";
import {
  Execution,
  RunExecutionRequest,
  RunExecutionResponse,
} from "../types/execution";

export async function triggerExecution(
  payload: RunExecutionRequest
): Promise<RunExecutionResponse> {
  return request<RunExecutionResponse>("/executions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchExecutions(
  limit = 20
): Promise<Execution[]> {
  const params = new URLSearchParams({ limit: limit.toString() });
  return request<Execution[]>(`/executions?${params.toString()}`);
}

export async function fetchExecution(
  executionId: number
): Promise<Execution> {
  return request<Execution>(`/executions/${executionId}`);
}

