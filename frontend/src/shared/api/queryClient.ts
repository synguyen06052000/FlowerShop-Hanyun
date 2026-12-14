import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./client";

/** Không thử lại lỗi 4xx; lỗi 5xx hoặc lỗi mạng thử lại tối đa 2 lần. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < 500) return false;
  return failureCount < 2;
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, staleTime: 30_000 } },
});
