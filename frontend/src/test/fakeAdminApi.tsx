import { MemoryRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminApp from "@/admin/AdminApp";

type Request = { body: any; query: URLSearchParams; params: Record<string, string> };
type Handler = (request: Request) => unknown;

export type Call = { method: string; path: string; query: string; body: any };

/** Trả mã khác 200 từ một handler. */
export const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });

function matcher(route: string) {
  const [method, pattern] = route.split(" ");
  const names: string[] = [];
  const source = pattern.replace(/:(\w+)/g, (_, name) => (names.push(name), "([^/]+)"));
  return { method, regex: new RegExp(`^${source}$`), names };
}

/**
 * API quản trị giả. `routes` có dạng "GET /admin/orders/:id" → handler.
 * Handler trả đối tượng (200), `undefined` (204), hoặc `reply(status, body)`. Đường không khai báo → 404.
 */
export function installFakeAdminApi(routes: Record<string, Handler>) {
  const table = Object.entries(routes).map(([route, handler]) => ({ ...matcher(route), handler }));
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    calls.push({ method, path: url.pathname, query: url.search, body });
    for (const { method: m, regex, names, handler } of table) {
      const found = m === method && regex.exec(url.pathname);
      if (!found) continue;
      const params = Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(found[i + 1])]));
      const result = handler({ body, query: url.searchParams, params });
      if (result instanceof Response) return result;
      return result === undefined ? new Response(null, { status: 204 }) : new Response(JSON.stringify(result), { status: 200 });
    }
    return new Response(JSON.stringify({ detail: "Không tìm thấy" }), { status: 404 });
  });
  return { calls, last: (method: string, path: RegExp | string) => calls.filter((c) => c.method === method && (typeof path === "string" ? c.path === path : path.test(c.path))).at(-1) };
}

export const ADMIN_USER = { id: 1, email: "chu@tiem.vn", full_name: "Chủ tiệm", phone: null, is_admin: true };
export const CUSTOMER_USER = { id: 2, email: "khach@tiem.vn", full_name: "Khách", phone: null, is_admin: false };

/** Đường cơ bản: đã đăng nhập bằng `user`. */
export const signedIn = (user = ADMIN_USER): Record<string, Handler> => ({
  "GET /auth/me": () => user,
  "POST /auth/logout": () => undefined,
});

export function renderAdmin(path: string) {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="*" element={<p>ngoài admin</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { user, ...view };
}
