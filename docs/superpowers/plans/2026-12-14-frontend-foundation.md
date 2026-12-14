# Frontend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng nền frontend Vite + React dùng chung cho trang khách (`/`) và trang quản trị (`/admin`), kèm các module dùng chung (giờ Việt Nam và quy tắc thời gian, gọi API, yêu thích của khách vãng lai, đăng nhập Google) để các màn hình nghiệp vụ sau này xây lên trên.

**Architecture:** Một ứng dụng Vite SPA trong `frontend/`. React Router chia hai nhánh: nhánh khách dùng Tailwind + shadcn/ui, nhánh quản trị được lazy-load và dùng Ant Design (locale vi_VN), nên khách không phải tải Ant Design. Hai bộ CSS được tách bằng CSS cascade layers. Các quy tắc thời gian là hàm thuần, luôn tính theo `Asia/Ho_Chi_Minh`, bất kể múi giờ của máy người dùng.

**Tech Stack:** Vite, React, TypeScript, React Router, Tailwind CSS v4, shadcn/ui, Ant Design v5, TanStack Query, dayjs (utc + timezone), Vitest + Testing Library + jsdom.

**Spec:** [docs/superpowers/specs/2026-12-14-ui-tech-stack-design.md](../specs/2026-12-14-ui-tech-stack-design.md); requirement nghiệp vụ: [overview.md](../../../overview.md).

## Global Constraints

- Múi giờ nghiệp vụ cố định: `Asia/Ho_Chi_Minh` (UTC+7).
- Đặt trước, hạn sửa, hạn hủy: thời điểm giao phải cách hiện tại **ít nhất 24 giờ** (đúng 24 giờ vẫn hợp lệ).
- Tự hủy đơn: sau **2 giờ làm việc** kể từ lúc đặt; thời gian ngoài giờ làm việc không tính. Ví dụ trong spec: giờ làm việc từ 7h, đơn đặt 23h có hạn 9h sáng hôm sau.
- Khung giờ giao mặc định ví dụ trong spec: 7h–21h.
- Trang `/admin` phải lazy-load; bundle đầu vào của trang khách không được chứa Ant Design.
- Ant Design dùng locale tiếng Việt (`vi_VN`).
- Toàn bộ code frontend viết bằng TypeScript.
- Ngoài phạm vi plan này: React Hook Form + Zod, FullCalendar, Recharts (thêm cùng màn hình đầu tiên cần đến), preview link/SEO, mọi màn hình nghiệp vụ.

## Review Focus

1. Khách ở nước ngoài (máy ở múi giờ khác) đặt hoa giao ở Việt Nam: mọi quy tắc thời gian vẫn phải tính theo giờ Việt Nam. Test chạy với `TZ=America/New_York` (Task 1, Task 4).
2. Đơn đặt sát giờ đóng cửa, ví dụ 20:30 khi shop làm 07:00–21:00: hạn thanh toán là 08:30 sáng hôm sau, không phải 22:30 (Task 4).
3. `localStorage` hỏng (JSON sai) hoặc bị chặn (Safari chế độ riêng tư ném lỗi khi ghi): yêu thích của khách coi như rỗng, trang không được crash (Task 6).
4. Mở thẳng hoặc tải lại một đường dẫn sâu như `/admin/orders`: vẫn hiện trang quản trị, không hiện trang trắng (Task 2).
5. API trả 401 hoặc 4xx: không tự thử lại; lỗi 5xx hoặc lỗi mạng: thử lại tối đa 2 lần (Task 5).

---

## File Structure

```
.gitignore                         # gốc dự án (mới, Task 1)
frontend/
  package.json, vite.config.ts, vitest.config.ts, tsconfig*.json, index.html, components.json
  scripts/check-admin-split.mjs    # kiểm tra admin tách bundle (Task 2)
  src/
    main.tsx                       # mount RouterProvider + QueryClientProvider
    index.css                      # khai báo thứ tự layer + Tailwind
    test/setup.ts                  # jest-dom matchers
    app/router.tsx                 # routes và createAppRouter
    customer/CustomerLayout.tsx
    customer/pages/HomePage.tsx
    admin/AdminApp.tsx             # default export, lazy; ConfigProvider + StyleProvider
    admin/AdminLayout.tsx
    components/ui/button.tsx       # do shadcn sinh ra
    lib/utils.ts                   # do shadcn sinh ra
    shared/time/shopTime.ts        # dayjs cấu hình múi giờ shop
    shared/time/orderRules.ts      # quy tắc 24h, khung giờ, hạn thanh toán
    shared/api/client.ts           # apiFetch, ApiError, API_BASE_URL
    shared/api/queryClient.ts
    shared/auth/googleLogin.ts
    shared/favorites/guestFavorites.ts
```

Test đặt cạnh file nguồn, đuôi `.test.ts(x)`.

---

### Task 1: Khởi tạo dự án Vite + React + Vitest

**Files:**
- Create: `.gitignore`, `frontend/` (từ template Vite), `frontend/vitest.config.ts`, `frontend/src/test/setup.ts`, `frontend/src/App.test.tsx` (tạm, xóa ở Task 2)

**Interfaces:**
- Produces: `npm test` chạy Vitest với jsdom, `process.env.TZ = "America/New_York"`; alias `@/*` → `frontend/src/*` trong cả `tsconfig.app.json` và `vite.config.ts`.

- [ ] **Step 1: Khởi tạo git và template**

Ở gốc dự án: `git init`; tạo `.gitignore` gồm `node_modules/`, `dist/`, `.env*`, `!.env.example`. Sau đó:
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
npm install -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 2: Cấu hình Vitest**

`vitest.config.ts`: dòng đầu tiên là `process.env.TZ = "America/New_York";` (để mọi test chạy ở múi giờ khác Việt Nam); `test.environment = "jsdom"`, `test.setupFiles = ["./src/test/setup.ts"]`, `test.globals = true`; dùng chung alias `@` với `vite.config.ts`. `setup.ts` import `@testing-library/jest-dom/vitest`. Thêm script `"test": "vitest run"` vào `package.json`.

- [ ] **Step 3: Viết smoke test**

```tsx
// src/App.test.tsx
import { render, screen } from "@testing-library/react";
import App from "./App";
test("renders app", () => {
  render(<App />);
  expect(screen.getByRole("heading")).toBeInTheDocument();
});
test("tests run outside Vietnam timezone", () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("America/New_York");
});
```

- [ ] **Step 4: Chạy test**

Run: `npm test` (trong `frontend/`)
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add .gitignore frontend
git commit -m "chore: scaffold Vite React frontend with Vitest"
```

---

### Task 2: Định tuyến hai nhánh, admin lazy-load

**Files:**
- Create: `src/app/router.tsx`, `src/app/router.test.tsx`, `src/customer/CustomerLayout.tsx`, `src/customer/pages/HomePage.tsx`, `src/admin/AdminApp.tsx`, `src/admin/AdminLayout.tsx`, `scripts/check-admin-split.mjs`
- Modify: `src/main.tsx`, `vite.config.ts` (`build.manifest: true`)
- Delete: `src/App.tsx`, `src/App.test.tsx`, `src/App.css`

**Interfaces:**
- Produces:
  - `export const routes: RouteObject[]` và `export function createAppRouter(): ReturnType<typeof createBrowserRouter>` trong `src/app/router.tsx`.
  - Route `/` → `CustomerLayout` (có `<Outlet/>`), index → `HomePage` (heading "Flower Order Website").
  - Route `/admin/*` → `lazy(() => import("@/admin/AdminApp"))` trong `<Suspense>`; `AdminApp` là default export, render `AdminLayout` (heading "Quản trị").

- [ ] **Step 1: Viết test thất bại**

```tsx
// src/app/router.test.tsx
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "./router";

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

test("customer home at /", async () => {
  renderAt("/");
  expect(await screen.findByRole("heading", { name: "Flower Order Website" })).toBeInTheDocument();
});
test("admin at /admin", async () => {
  renderAt("/admin");
  expect(await screen.findByRole("heading", { name: "Quản trị" })).toBeInTheDocument();
});
test("deep admin path still renders admin", async () => {
  renderAt("/admin/orders");
  expect(await screen.findByRole("heading", { name: "Quản trị" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `npm install react-router && npm test -- src/app/router.test.tsx`
Expected: FAIL, không tìm thấy `./router`.

- [ ] **Step 3: Cài đặt routes, layout, `main.tsx`**

`main.tsx` render `<RouterProvider router={createAppRouter()} />`. Xóa các file App mẫu.

- [ ] **Step 4: Chạy lại test**

Run: `npm test`
Expected: tất cả pass.

- [ ] **Step 5: Viết `scripts/check-admin-split.mjs`**

Đọc `dist/.vite/manifest.json`. Kiểm tra: (a) mục `src/admin/AdminApp.tsx` có `isDynamicEntry: true`; (b) duyệt đệ quy các `imports` tĩnh từ mục `index.html`, không gặp `src/admin/AdminApp.tsx`. Sai thì `process.exit(1)` kèm thông báo, đúng thì in `admin split OK`. Thêm script `"check:split": "vite build && node scripts/check-admin-split.mjs"`.

- [ ] **Step 6: Chạy kiểm tra tách bundle**

Run: `npm run check:split`
Expected: in ra `admin split OK`.

- [ ] **Step 7: Commit**

```bash
git add -A frontend
git commit -m "feat: customer and lazy-loaded admin route branches"
```

---

### Task 3: Giao diện hai nhánh: Tailwind + shadcn/ui (khách), Ant Design (admin), tách layer CSS

**Files:**
- Create: `src/index.css` (thay nội dung), `components.json`, `src/components/ui/button.tsx`, `src/lib/utils.ts` (do shadcn sinh), `src/admin/AdminApp.test.tsx`, `src/customer/pages/HomePage.test.tsx`
- Modify: `vite.config.ts`, `src/admin/AdminApp.tsx`, `src/customer/pages/HomePage.tsx`, `src/main.tsx`

**Interfaces:**
- Consumes: `AdminApp`, `HomePage` từ Task 2.
- Produces: `Button` của shadcn tại `@/components/ui/button`; `AdminApp` bọc nội dung trong `<StyleProvider layer>` + `<ConfigProvider locale={viVN}>`.

- [ ] **Step 1: Cài thư viện**

```bash
npm install tailwindcss @tailwindcss/vite antd @ant-design/cssinjs
npx shadcn@latest init -d
npx shadcn@latest add button
```
Thêm plugin `tailwindcss()` vào `vite.config.ts`.

- [ ] **Step 2: Viết test thất bại**

```tsx
// src/admin/AdminApp.test.tsx
test("admin uses Vietnamese antd locale", async () => {
  render(<MemoryRouter><AdminApp /></MemoryRouter>);
  // AdminLayout hiển thị một <DatePicker /> của antd; placeholder theo vi_VN
  expect(await screen.findByPlaceholderText("Chọn thời điểm")).toBeInTheDocument();
});
// src/customer/pages/HomePage.test.tsx
test("home renders shadcn button", () => {
  render(<HomePage />);
  expect(screen.getByRole("button", { name: "Xem hoa" })).toHaveAttribute("data-slot", "button");
});
```
Nếu placeholder `vi_VN` của DatePicker ở phiên bản antd đã cài khác "Chọn thời điểm", lấy đúng chuỗi từ `antd/locale/vi_VN` (`DatePicker.lang.placeholder`) và dùng trong test. Chuỗi phải là tiếng Việt.

- [ ] **Step 3: Chạy để thấy test thất bại**

Run: `npm test`
Expected: FAIL ở 2 test mới.

- [ ] **Step 4: Cài đặt**

- `src/index.css`: dòng đầu `@layer theme, base, antd, components, utilities;`, tiếp theo `@import "tailwindcss";`. Như vậy preflight của Tailwind (layer `base`) không đè style antd (layer `antd`). `main.tsx` import file này.
- `AdminApp`: `<StyleProvider layer><ConfigProvider locale={viVN}>…` (import `viVN` từ `antd/locale/vi_VN`, `StyleProvider` từ `@ant-design/cssinjs`). `AdminLayout` dùng `Layout` của antd và có một `DatePicker` mẫu.
- `HomePage`: thêm `<Button>Xem hoa</Button>` của shadcn.

- [ ] **Step 5: Chạy test và kiểm tra tách bundle**

Run: `npm test && npm run check:split`
Expected: tất cả pass, in ra `admin split OK`.

- [ ] **Step 6: Kiểm tra bằng mắt**

Run: `npm run dev`. Mở `/` và `/admin` (bằng Playwright hoặc trình duyệt) rồi chụp màn hình. Expected: nút shadcn ở `/` có style Tailwind; DatePicker và Layout ở `/admin` có viền và padding chuẩn antd, không bị preflight làm phẳng.

- [ ] **Step 7: Commit**

```bash
git add -A frontend
git commit -m "feat: Tailwind+shadcn for customer, Ant Design vi_VN for admin with CSS layers"
```

---

### Task 4: Giờ Việt Nam và quy tắc thời gian đặt hàng

**Files:**
- Create: `src/shared/time/shopTime.ts`, `src/shared/time/orderRules.ts`, `src/shared/time/orderRules.test.ts`

**Interfaces:**
- Produces (`shopTime.ts`):
  - `export const SHOP_TZ = "Asia/Ho_Chi_Minh"`
  - `export function shopTime(input?: string | Date | Dayjs): Dayjs`: không có đối số thì trả thời điểm hiện tại; chuỗi không kèm offset được hiểu là giờ Việt Nam (`dayjs.tz(input, SHOP_TZ)`); `Date` hoặc chuỗi có offset thì đổi sang `SHOP_TZ`.
- Produces (`orderRules.ts`):
  - `export type DailyHours = { open: string; close: string }`, dạng `"HH:mm"`
  - `export function hasAtLeast24hBefore(deliveryAt: Dayjs, now: Dayjs): boolean`: dùng cho đặt trước, hạn sửa, hạn hủy.
  - `export function isWithinHours(at: Dayjs, hours: DailyHours): boolean`: tính theo giờ Việt Nam, bao gồm cả `open` và `close`.
  - `export function paymentDeadline(placedAt: Dayjs, workingHours: DailyHours, workingHoursToAdd = 2): Dayjs`

- [ ] **Step 1: Viết test thất bại**

```ts
// src/shared/time/orderRules.test.ts — chạy với TZ=America/New_York (Task 1)
const H = { open: "07:00", close: "21:00" };
const t = (s: string) => shopTime(s); // giờ Việt Nam
const fmt = (d: Dayjs) => d.tz(SHOP_TZ).format("YYYY-MM-DD HH:mm");

test("naive string is Vietnam time", () => {
  expect(shopTime("2026-02-10 09:00").utc().format("YYYY-MM-DD HH:mm")).toBe("2026-02-10 02:00");
});
test("24h boundary inclusive", () => {
  expect(hasAtLeast24hBefore(t("2026-02-11 10:00"), t("2026-02-10 10:00"))).toBe(true);
  expect(hasAtLeast24hBefore(t("2026-02-11 09:59"), t("2026-02-10 10:00"))).toBe(false);
});
test("delivery window inclusive", () => {
  expect(isWithinHours(t("2026-02-10 07:00"), H)).toBe(true);
  expect(isWithinHours(t("2026-02-10 21:00"), H)).toBe(true);
  expect(isWithinHours(t("2026-02-10 21:01"), H)).toBe(false);
  expect(isWithinHours(t("2026-02-10 06:59"), H)).toBe(false);
});
test.each([
  ["2026-02-09 23:00", "2026-02-10 09:00"], // ví dụ trong spec
  ["2026-02-10 10:00", "2026-02-10 12:00"],
  ["2026-02-10 20:30", "2026-02-11 08:30"], // Review Focus #2
  ["2026-02-10 05:00", "2026-02-10 09:00"],
  ["2026-02-10 21:00", "2026-02-11 09:00"],
  ["2026-02-10 19:00", "2026-02-10 21:00"],
])("payment deadline %s -> %s", (placed, expected) => {
  expect(fmt(paymentDeadline(t(placed), H))).toBe(expected);
});
```

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `npm install dayjs && npm test -- src/shared/time`
Expected: FAIL, chưa có module.

- [ ] **Step 3: Cài đặt `shopTime.ts` và `orderRules.ts`**

`shopTime.ts` extend plugin `utc` và `timezone` một lần. Thuật toán của `paymentDeadline`: con trỏ = `placedAt` (giờ Việt Nam), còn lại = `workingHoursToAdd` × 60 phút. Lặp: nếu con trỏ trước giờ mở cửa trong ngày thì kéo lên giờ mở cửa; nếu con trỏ từ giờ đóng cửa trở đi thì chuyển sang giờ mở cửa ngày hôm sau; ngược lại lấy `min(còn lại, đóng cửa − con trỏ)`, cộng vào con trỏ và trừ khỏi phần còn lại. Dừng khi phần còn lại bằng 0.

- [ ] **Step 4: Chạy test**

Run: `npm test -- src/shared/time`
Expected: tất cả pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/shared/time frontend/package.json frontend/package-lock.json
git commit -m "feat: Vietnam-time order rules (24h lead, delivery window, 2 working-hour deadline)"
```

---

### Task 5: Gọi API, TanStack Query, đăng nhập Google

**Files:**
- Create: `src/shared/api/client.ts`, `src/shared/api/client.test.ts`, `src/shared/api/queryClient.ts`, `src/shared/api/queryClient.test.ts`, `src/shared/auth/googleLogin.ts`, `src/shared/auth/googleLogin.test.ts`, `frontend/.env.example`
- Modify: `src/main.tsx` (bọc `QueryClientProvider`)

**Interfaces:**
- Produces:
  - `export const API_BASE_URL: string`: lấy `import.meta.env.VITE_API_BASE_URL`, mặc định `"http://localhost:8000"`.
  - `export class ApiError extends Error { constructor(public status: number, public body: unknown) }`
  - `export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T>`: luôn gửi `credentials: "include"`; thêm `Content-Type: application/json` khi có `body`; status không phải 2xx thì ném `ApiError` (body là JSON nếu parse được, không thì là text); status 204 trả `undefined`.
  - `export function shouldRetry(failureCount: number, error: unknown): boolean` và `export const queryClient`: `retry: shouldRetry`, `staleTime: 30_000`.
  - `export function googleLoginUrl(returnTo: string): string` → `${API_BASE_URL}/auth/google/login?return_to=${encodeURIComponent(returnTo)}`; `export function startGoogleLogin(returnTo: string): void` gán `window.location.href`. Đường dẫn `/auth/google/login` là hợp đồng đề xuất cho backend, cần xác nhận khi thiết kế API.

- [ ] **Step 1: Viết test thất bại**

```ts
// client.test.ts (stub global fetch bằng vi.fn)
test("returns parsed JSON and sends credentials", async () => { /* fetch trả 200 {"a":1} → kết quả {a:1}; init.credentials === "include"; URL === API_BASE_URL + "/products" */ });
test("throws ApiError with status and JSON body on 401", async () => { /* 401 {"detail":"x"} → rejects ApiError, status 401, body {detail:"x"} */ });
test("204 returns undefined", async () => { /* ... */ });
// queryClient.test.ts
test.each([[0, new ApiError(401, null), false], [0, new ApiError(404, null), false],
           [0, new ApiError(500, null), true], [1, new TypeError("network"), true],
           [2, new ApiError(503, null), false]])("shouldRetry(%i, %o) = %s", (n, e, r) =>
  expect(shouldRetry(n, e)).toBe(r));
// googleLogin.test.ts
test("builds login URL with encoded return path", () =>
  expect(googleLoginUrl("/tai-khoan?tab=don")).toBe(
    "http://localhost:8000/auth/google/login?return_to=%2Ftai-khoan%3Ftab%3Ddon"));
```
Viết đầy đủ phần thân của 3 test `client.test.ts` theo chú thích.

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `npm install @tanstack/react-query && npm test -- src/shared/api src/shared/auth`
Expected: FAIL, chưa có module.

- [ ] **Step 3: Cài đặt các module, `.env.example` (`VITE_API_BASE_URL=http://localhost:8000`) và bọc provider trong `main.tsx`**

- [ ] **Step 4: Chạy test**

Run: `npm test`
Expected: tất cả pass.

- [ ] **Step 5: Commit**

```bash
git add -A frontend
git commit -m "feat: API client, query client retry policy, Google login redirect"
```

---

### Task 6: Yêu thích của khách vãng lai

**Files:**
- Create: `src/shared/favorites/guestFavorites.ts`, `src/shared/favorites/guestFavorites.test.ts`

**Interfaces:**
- Produces:
  - `export const GUEST_FAVORITES_KEY = "flowershop.guestFavorites"`
  - `export function getGuestFavorites(): string[]`
  - `export function isGuestFavorite(productId: string): boolean`
  - `export function toggleGuestFavorite(productId: string): string[]`: trả về danh sách mới; nếu ghi `localStorage` lỗi thì vẫn trả danh sách mới, không ném lỗi.
  - `export async function mergeGuestFavorites(send: (ids: string[]) => Promise<void>): Promise<void>`: danh sách rỗng thì không gọi `send`; chỉ xóa khỏi `localStorage` sau khi `send` thành công; `send` lỗi thì giữ nguyên danh sách và ném lỗi ra ngoài.

- [ ] **Step 1: Viết test thất bại**

```ts
beforeEach(() => localStorage.clear());
test("toggle adds then removes", () => {
  expect(toggleGuestFavorite("p1")).toEqual(["p1"]);
  expect(toggleGuestFavorite("p1")).toEqual([]);
});
test("corrupted JSON reads as empty", () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, "{oops");
  expect(getGuestFavorites()).toEqual([]);
});
test("non-array JSON reads as empty", () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, '{"a":1}');
  expect(getGuestFavorites()).toEqual([]);
});
test("storage write failure does not throw", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("QuotaExceeded"); });
  expect(toggleGuestFavorite("p1")).toEqual(["p1"]);
});
test("merge sends ids then clears", async () => {
  toggleGuestFavorite("p1"); toggleGuestFavorite("p2");
  const send = vi.fn().mockResolvedValue(undefined);
  await mergeGuestFavorites(send);
  expect(send).toHaveBeenCalledWith(["p1", "p2"]);
  expect(getGuestFavorites()).toEqual([]);
});
test("merge failure keeps ids", async () => {
  toggleGuestFavorite("p1");
  await expect(mergeGuestFavorites(vi.fn().mockRejectedValue(new Error("x")))).rejects.toThrow();
  expect(getGuestFavorites()).toEqual(["p1"]);
});
test("merge with empty list does not call send", async () => {
  const send = vi.fn();
  await mergeGuestFavorites(send);
  expect(send).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `npm test -- src/shared/favorites`
Expected: FAIL, chưa có module.

- [ ] **Step 3: Cài đặt `guestFavorites.ts`**

Đọc `localStorage` trong `try/catch`, chỉ chấp nhận mảng chuỗi.

- [ ] **Step 4: Chạy toàn bộ test, build và kiểm tra tách bundle**

Run: `npm test && npm run check:split`
Expected: tất cả pass, in ra `admin split OK`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/shared/favorites
git commit -m "feat: guest favorites in localStorage with safe merge"
```
