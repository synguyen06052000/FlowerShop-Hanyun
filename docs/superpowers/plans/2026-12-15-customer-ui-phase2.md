# UI khách đợt 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách tra cứu/hủy đơn, đăng ký/đăng nhập, quản lý tài khoản và xem lịch sử đơn trên giao diện khách.

**Architecture:** Thêm `shared/auth` (api + `useCurrentUser`) và mở rộng `shared/orders/api.ts`; trang mới trong `customer/pages`, một component `OrderDetail` dùng chung. Dữ liệu qua TanStack Query, test bằng `src/test/fakeApi.ts`.

**Tech Stack:** React 19, React Router 7, TanStack Query, Tailwind v4/shadcn, Vitest + Testing Library. Không dùng Ant Design (chỉ admin; `npm run check:split` phải xanh).

**Spec:** [2026-12-15-customer-ui-phase2-design.md](../specs/2026-12-15-customer-ui-phase2-design.md)

## Global Constraints

- Giao diện tiếng Việt; tiền định dạng bằng `shared/format.ts`; ngày giờ bằng `shared/time`.
- Gọi API qua `shared/api/client.ts` (cookie `fs_session`, `credentials: include`); không tự thêm thư viện HTTP.
- Không dùng Ant Design trong `src/customer` và `src/shared`.
- Route tham số là `:token` (không còn `:maDon`).
- `returnTo` chỉ nhận đường dẫn nội bộ: bắt đầu bằng `/`, không bắt đầu bằng `//`, không chứa `://`.
- Không dựng nút/phần mockup mà backend chưa có (sổ người nhận, sửa đơn, thông báo, ghi nhớ đăng nhập).
- Cập nhật `docs/TIEN-DO.md` sau mỗi task; commit kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Chạy kiểm tra cuối task: `npm test`, `npx tsc -b`, `npm run lint`, `npm run check:split` trong `frontend/`.

## Review Focus

1. Mã đơn nhập thường, có `#`, có khoảng trắng thừa → vẫn tra được (Task 2).
2. Tra cứu sai → một thông báo chung, không lộ mã hay liên hệ sai (Task 2).
3. Bấm "Hủy đơn" hai lần / hủy khi đã quá hạn (409) → một request, hiện đúng thông báo backend, đơn tải lại (Task 3).
4. `returnTo=//evil.com` hoặc `https://…` → bỏ qua, về `/tai-khoan` (Task 4).
5. Đăng nhập sai mật khẩu, email đã tồn tại khi đăng ký, token đặt lại hết hạn → hiện lỗi, không treo nút (Task 4, 5).
6. Tài khoản Google đổi mật khẩu (400) → hiện lỗi, form còn dùng được (Task 6).
7. Đăng xuất rồi vào `/tai-khoan` → về đăng nhập, không còn thấy đơn người trước trong cache (Task 4, 6).

---

### Task 1: Nền xác thực dùng chung và header

**Files:**
- Create: `frontend/src/shared/auth/api.ts`, `frontend/src/shared/auth/useCurrentUser.ts`, `frontend/src/shared/auth/returnTo.ts`
- Modify: `frontend/src/customer/layout/SiteHeader.tsx`, `frontend/src/test/fakeApi.ts`
- Test: `frontend/src/shared/auth/returnTo.test.ts`, `frontend/src/shared/auth/api.test.ts`, `frontend/src/customer/layout/SiteHeader.test.tsx`

**Interfaces:**
- Produces:
  - `type CurrentUser = { id: number; email: string; fullName: string; phone: string | null }` (đã chuyển từ snake_case; bỏ `is_admin`)
  - `getMe(): Promise<CurrentUser | null>` (401 → `null`)
  - `login(email, password)`, `register({email,password,fullName,phone})`, `logout()`, `updateProfile({fullName?,phone?})`, `changePassword(current,next)`, `requestPasswordReset(email)`, `confirmPasswordReset(token,newPassword)` — mỗi hàm ném `ApiError` có `message` tiếng Việt của backend khi lỗi
  - `useCurrentUser(): UseQueryResult<CurrentUser | null>` (query key `["me"]`, `retry: false`)
  - `useLogout(): () => Promise<void>` — gọi `logout()`, rồi `removeQueries` cho `["me"]`, `["my-orders"]`, `["favorites"]`
  - `safeReturnTo(raw: string | null | undefined, fallback = "/tai-khoan"): string`

- [x] **Step 1: Test `safeReturnTo`** — `"/tai-khoan"` → giữ; `"//evil.com"`, `"https://x.com"`, `"javascript:1"`, `""`, `null` → `"/tai-khoan"`; `"/mau-hoa?x=1"` → giữ.
- [x] **Step 2: Test `api.test.ts`** — `getMe` 401 → `null`; 200 → map `full_name`→`fullName`; `login` sai (400/401) ném `ApiError` giữ nguyên `detail`.
- [x] **Step 3: Test header** — chưa đăng nhập: có liên kết "Đăng nhập" tới `/dang-nhap`; đã đăng nhập (`/auth/me` trả user): hiện tên, nút "Đăng xuất" gọi `POST /auth/logout` rồi trở lại "Đăng nhập". Liên kết "Tài khoản" luôn có.
- [x] **Step 4: Chạy, thấy FAIL** — `npx vitest run src/shared/auth src/customer/layout`. Expected: FAIL (thiếu module).
- [x] **Step 5: Cài đặt** theo Interfaces; header dùng `useCurrentUser`, nút đăng xuất dùng `useLogout`. Mở rộng `fakeApi` thêm route cho `/auth/*` và `/me/orders` (cấu hình được: người dùng hiện tại, danh sách đơn).
- [x] **Step 6: Chạy lại, PASS**, rồi bộ kiểm tra cuối task. Cập nhật TIEN-DO, commit `feat: customer auth foundation and header`.

### Task 2: Tra cứu đơn `/tra-cuu`

**Files:**
- Create: `frontend/src/customer/pages/LookupPage.tsx`; Modify: `frontend/src/shared/orders/api.ts`, `frontend/src/app/router.tsx`
- Test: `frontend/src/customer/pages/LookupPage.test.tsx`; mở rộng `frontend/src/shared/orders/api.test.ts`

**Interfaces:**
- Produces: `lookupOrder(code: string, contact: string): Promise<Order>` (ném `OrderNotFoundError` khi 404); `normalizeOrderCode(raw: string): string` (bỏ `#`, trim, viết hoa).
- Mockup: `docs/UI/ban-cuoi/tra_c_u_n_h_ng_hanyun`. Bỏ khối "đơn gần đây" mẫu và chuông thông báo.

- [x] **Step 1: Test `normalizeOrderCode`** — `" #hy-261214-08 "` → `"HY-261214-08"`.
- [x] **Step 2: Test trang** — nhập mã + SĐT, submit → `POST /orders/lookup` body `{code: "HY-…", contact}` rồi điều hướng `/don-hang/{token}`; 404 → thông báo "Không tìm thấy đơn. Kiểm tra lại mã đơn và số điện thoại/email đặt hàng." (cùng một câu cho mọi nguyên nhân); ô trống → báo lỗi tại ô, không gọi API; nút bị khóa khi đang gửi (bấm hai lần chỉ một request).
- [x] **Step 3: FAIL** → **Step 4: cài đặt** `LookupPage`, hàm API, thay route `tra-cuu` → **Step 5: PASS** + kiểm tra cuối. TIEN-DO, commit `feat: order lookup page`.

### Task 3: Chi tiết và hủy đơn `/don-hang/:token`

**Files:**
- Create: `frontend/src/customer/components/OrderDetail.tsx`, `frontend/src/customer/pages/OrderPage.tsx`; Modify: `frontend/src/shared/orders/api.ts`, `frontend/src/app/router.tsx`, `frontend/src/customer/pages/OrderSuccessPage.tsx`
- Test: `frontend/src/customer/pages/OrderPage.test.tsx`; mở rộng `OrderSuccessPage.test.tsx`

**Interfaces:**
- Consumes: `getOrderByToken(token)` (Task trước đã có).
- Produces: `cancelOrder(token): Promise<Order>`; `CancelRejectedError(message)` khi 409; `<OrderDetail order={Order} onCancel={() => void} cancelling={boolean} cancelError={string|null} />`.
- Mockup: `docs/UI/ban-cuoi/chi_ti_t_n_h_ng_hanyun`. Bỏ khối "chênh lệch +350.000đ" và nút sửa.

- [x] **Step 1: Test trang** (dữ liệu đơn từ `fakeApi`): hiện mã, trạng thái, người đặt, từng dòng (tên, size, số lượng, giá), phí giao, tổng, cọc, các mốc `timeline`; đơn `cho_xac_nhan` còn hạn → có khối chuyển khoản (số tiền cọc, nội dung CK = mã đơn); đơn khác → không có khối đó.
- [x] **Step 2: Test hủy** — `can_cancel=false` → không có nút; `true` → nút "Hủy đơn" mở hộp xác nhận, "Giữ đơn" đóng không gọi API, "Xác nhận hủy" gửi đúng **một** `POST /orders/by-token/{token}/cancel` dù bấm hai lần, sau đó hiện trạng thái "Đã hủy". 409 "Đã quá hạn hủy đơn…" → hiện nguyên văn và tải lại đơn (nút biến mất nếu `can_cancel` giờ là false). Token lạ (404) → trang "Không tìm thấy đơn" có liên kết `/tra-cuu`.
- [x] **Step 3: Test trang thành công** — liên kết "Xem chi tiết & theo dõi đơn" trỏ `/don-hang/{token}`.
- [x] **Step 4: FAIL** → **Step 5: cài đặt**; hộp xác nhận dùng thành phần dialog đã có trong shadcn của dự án (nếu chưa có, dùng `<dialog>` có `role="dialog"`) → **Step 6: PASS** + kiểm tra cuối. TIEN-DO, commit `feat: order detail and cancel`.

### Task 4: Đăng nhập, đăng ký, quên mật khẩu `/dang-nhap`

**Files:**
- Create: `frontend/src/customer/pages/LoginPage.tsx`; Modify: `frontend/src/app/router.tsx` (route ngoài `MainLayout`, dạng trang riêng như mockup), `frontend/src/shared/favorites/useFavorites.ts`
- Test: `frontend/src/customer/pages/LoginPage.test.tsx`; mở rộng `useFavorites.test.tsx`

**Interfaces:**
- Consumes: hàm auth và `safeReturnTo` (Task 1); `startGoogleLogin(returnTo)` (có sẵn).
- Produces: `mergeFavorites(productIds: string[]): Promise<string[]>` trong `shared/favorites`; sau khi đăng nhập/đăng ký `useFavorites` dùng danh sách server (guest storage được dọn sau merge thành công).
- Mockup: `docs/UI/ban-cuoi/ng_nh_p_hanyun` (chỉ phần Khách hàng; bỏ tab quản trị, bỏ "Ghi nhớ đăng nhập").

- [x] **Step 1: Test đăng nhập** — đúng → `POST /auth/login`, rồi `POST /favorites/merge` với yêu thích của khách, rồi điều hướng tới `returnTo` hợp lệ hoặc `/tai-khoan`; `returnTo=//evil.com` → `/tai-khoan`; sai mật khẩu → hiện lỗi backend, nút dùng lại được; `?loi=google` → thông báo lỗi Google.
- [x] **Step 2: Test đăng ký** — thiếu họ tên/SĐT, mật khẩu < 8 ký tự → lỗi tại ô, không gọi API; email đã tồn tại (409/400) → hiện lỗi; thành công → đã đăng nhập (me cache cập nhật), merge yêu thích, điều hướng.
- [x] **Step 3: Test quên mật khẩu** — gửi email → luôn hiện "Nếu email này đã đăng ký, liên kết đặt lại mật khẩu đã được gửi." kể cả khi API trả 404/lỗi mạng không phải 5xx; nút "Tiếp tục với Google" gọi `startGoogleLogin` với `returnTo` đã lọc (stub `location`).
- [x] **Step 4: Test merge yêu thích** — mock server trả danh sách gộp; sau merge, khóa guest được xóa; merge lỗi → giữ yêu thích guest (không mất dữ liệu) và vẫn đăng nhập.
- [x] **Step 5: FAIL** → **Step 6: cài đặt** → **Step 7: PASS** + kiểm tra cuối. TIEN-DO, commit `feat: customer sign-in, sign-up and password reset request`.

### Task 5: Đặt lại mật khẩu `/dat-lai-mat-khau`

**Files:**
- Create: `frontend/src/customer/pages/ResetPasswordPage.tsx`; Modify: `frontend/src/app/router.tsx`
- Test: `frontend/src/customer/pages/ResetPasswordPage.test.tsx`

**Interfaces:** Consumes `confirmPasswordReset(token, newPassword)`. Token đọc từ `?token=`. Mockup: khối "Đặt mật khẩu mới" trong `ng_nh_p_hanyun`.

- [x] **Step 1: Test** — thiếu `token` → thông báo "Liên kết không hợp lệ" + liên kết xin lại ở `/dang-nhap`; hai ô không khớp → "Hai mật khẩu chưa trùng khớp." không gọi API; < 8 ký tự → lỗi; thành công → gửi `{token, new_password}` rồi hiện thông báo thành công + liên kết đăng nhập; backend 400 (hết hạn) → hiện lỗi và liên kết xin lại.
- [x] **Step 2: FAIL** → **Step 3: cài đặt** → **Step 4: PASS** + kiểm tra cuối. TIEN-DO, commit `feat: password reset page`.

### Task 6: Tài khoản `/tai-khoan`

**Files:**
- Create: `frontend/src/customer/pages/AccountPage.tsx`; Modify: `frontend/src/shared/orders/api.ts` (thêm `getMyOrders()`), `frontend/src/app/router.tsx`
- Test: `frontend/src/customer/pages/AccountPage.test.tsx`

**Interfaces:** Consumes `useCurrentUser`, `updateProfile`, `changePassword`, `useLogout`. Produces `getMyOrders(): Promise<Order[]>` (query key `["my-orders"]`, mới nhất trước). Mockup: `t_i_kho_n_hanyun` — giữ thẻ hồ sơ, form sửa, đổi mật khẩu, lịch sử đơn; bỏ sổ người nhận và đổi email.

- [x] **Step 1: Test chuyển hướng** — `/auth/me` 401 → điều hướng `/dang-nhap?returnTo=%2Ftai-khoan`; trong lúc tải không nhấp nháy form.
- [x] **Step 2: Test hồ sơ** — hiện tên, email, SĐT, số đơn; sửa tên/SĐT → `PATCH /auth/me` body chỉ gồm trường đổi, thẻ hồ sơ cập nhật; tên rỗng → lỗi tại ô.
- [x] **Step 3: Test đổi mật khẩu** — mới ≠ xác nhận → lỗi, không gọi API; thành công → thông báo, ô được xóa; 400 "Mật khẩu hiện tại không đúng" (và tài khoản Google không có mật khẩu) → hiện lỗi, form còn dùng được.
- [x] **Step 4: Test lịch sử** — mỗi đơn: mã, trạng thái, ngày giao, tổng, liên kết `/don-hang/{token}`; không có đơn → "Bạn chưa có đơn nào." kèm liên kết `/mau-hoa`.
- [x] **Step 5: Test đăng xuất** — "Đăng xuất" → về `/`, rồi vào `/tai-khoan` chuyển đăng nhập và `["my-orders"]` đã bị xóa khỏi cache (user B đăng nhập sau không thấy đơn của A).
- [x] **Step 6: FAIL** → **Step 7: cài đặt** → **Step 8: PASS** + kiểm tra cuối. TIEN-DO, commit `feat: customer account page`.

### Task 7: Chạy thử thật và tài liệu

**Files:** Modify: `frontend/README.md`, `docs/TIEN-DO.md`, router test cho các route mới.

- [ ] **Step 1:** Cập nhật `router.test.tsx`: không còn route nào dùng `ComingSoonPage` ngoài những mục thật sự chưa làm (nếu không còn thì xóa `ComingSoonPage` và test liên quan).
- [ ] **Step 2: Chạy thật** (Postgres riêng + backend + vite, như các đợt trước): khách đặt đơn → trang thành công → "Xem chi tiết" → hủy đơn (kiểm tra DB `da_huy`); mở `/tra-cuu` nhập mã bằng chữ thường + SĐT; đăng ký tài khoản mới → `/tai-khoan` thấy đơn mới; đăng xuất → `/tai-khoan` về đăng nhập; đăng nhập lại; quên mật khẩu → lấy link từ log email của backend → đặt lại → đăng nhập mật khẩu mới. Chụp màn 1280px và 360px cho mỗi trang mới.
- [ ] **Step 3:** Chạy toàn bộ `npm test`, `npx tsc -b`, `npm run lint`, `npm run check:split`. Expected: tất cả xanh, "admin split OK".
- [ ] **Step 4:** Cập nhật TIEN-DO (đợt 2 xong, danh sách việc để lại), README; dừng mọi tiến trình đã tự chạy; commit `docs: customer ui phase 2`.
