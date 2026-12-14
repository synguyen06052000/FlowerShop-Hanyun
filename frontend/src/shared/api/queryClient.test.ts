import { ApiError } from "./client";
import { queryClient, shouldRetry } from "./queryClient";

test.each([
  [0, new ApiError(401, null), false],
  [0, new ApiError(404, null), false],
  [0, new ApiError(500, null), true],
  [1, new TypeError("network"), true],
  [2, new ApiError(503, null), false],
])("shouldRetry(%i, %o) = %s", (n, e, r) => expect(shouldRetry(n, e)).toBe(r));

test("query client uses the retry policy and 30s stale time", () => {
  const defaults = queryClient.getDefaultOptions().queries;
  expect(defaults?.retry).toBe(shouldRetry);
  expect(defaults?.staleTime).toBe(30_000);
});
