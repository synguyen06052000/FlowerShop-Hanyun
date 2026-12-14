import { API_BASE_URL, ApiError, apiFetch } from "./client";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

test("returns parsed JSON and sends credentials", async () => {
  fetchMock.mockResolvedValue(new Response('{"a":1}', { status: 200 }));
  await expect(apiFetch("/products")).resolves.toEqual({ a: 1 });
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe(`${API_BASE_URL}/products`);
  expect(init.credentials).toBe("include");
});

test("sends JSON content type only when there is a body", async () => {
  fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }));
  await apiFetch("/a");
  await apiFetch("/b", { method: "POST", body: "{}" });
  expect(new Headers(fetchMock.mock.calls[0][1].headers).has("Content-Type")).toBe(false);
  expect(new Headers(fetchMock.mock.calls[1][1].headers).get("Content-Type")).toBe("application/json");
});

test("throws ApiError with status and JSON body on 401", async () => {
  fetchMock.mockResolvedValue(new Response('{"detail":"x"}', { status: 401 }));
  const error = await apiFetch("/me").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 401, body: { detail: "x" } });
});

test("keeps a non-JSON error body as text", async () => {
  fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
  await expect(apiFetch("/x")).rejects.toMatchObject({ status: 502, body: "Bad Gateway" });
});

test("204 returns undefined", async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  await expect(apiFetch("/x")).resolves.toBeUndefined();
});
