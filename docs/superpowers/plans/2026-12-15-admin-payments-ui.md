# Giao diện admin cho sổ thanh toán Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chủ tiệm xem và ghi sổ thanh toán của từng đơn ngay trong giao diện quản trị.

**Architecture:** Thêm `admin/api/payments.ts` (gọi API sổ), `admin/orders/PaymentSection.tsx` (tóm tắt, sổ, form) gắn vào `OrderDrawer`; `AdminOrder` có thêm `payment`. Dữ liệu qua TanStack Query; test bằng `fakeAdminApi`.

**Tech Stack:** React 19, Ant Design 6 (chỉ trong `src/admin`), TanStack Query, Vitest + Testing Library.

**Spec:** [2026-12-15-admin-payments-ui-design.md](../specs/2026-12-15-admin-payments-ui-design.md)

## Global Constraints

- Ant Design chỉ dùng trong `src/admin`; `npm run check:split` phải báo "admin split OK".
- Tiền hiển thị bằng `formatVnd` (`@/shared/format`); thời gian bằng `stamp` (`admin/format.ts`).
- API (backend đã có): `GET /admin/orders/{id}/payments` → `{summary, entries}`; `POST …/payments` body `{request_id, kind: "thu"|"hoan", amount, method: "chuyen_khoan"|"tien_mat", note}` → 201 (mới) hoặc 200 (gửi lại cùng `request_id`). Trường `payment` trong đơn: `{total, paid, refunded, outstanding, refund_due, status}`.
- Lỗi hiển thị bằng `describeError` (`admin/api/errors.ts`).
- Chạy trong `frontend/`: `npm test`, `npx tsc -b`, `npm run lint`, `npm run check:split`. Mỗi task cập nhật bảng "Giao diện admin cho sổ thanh toán" trong `docs/TIEN-DO.md`; commit kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Bấm "Ghi vào sổ" hai lần liền → một request; lỗi mạng rồi bấm lại → cùng `request_id`; đổi số tiền sau lỗi → `request_id` mới (Task 3).
2. Server từ chối (vượt hạn mức) → hiện nguyên văn, giữ số đã nhập, nút dùng lại được (Task 3).
3. Số tiền rỗng, 0, âm, có phần thập phân → báo lỗi tại chỗ, không gọi API (Task 3).
4. Ghi cọc làm đơn tự xác nhận → trạng thái trong ngăn và dòng trong danh sách đổi theo mà không cần tải lại (Task 3).
5. Đơn hủy đã thu → cảnh báo "cần hoàn", form Hoàn gợi sẵn đúng số, sau khi hoàn đủ cảnh báo biến mất (Task 2, 3).
6. Mở đơn khi tải sổ lỗi → báo lỗi có nút thử lại, phần còn lại của ngăn vẫn dùng được (Task 2).

---

### Task 1: Dữ liệu `payment` và cột "Thanh toán"

**Files:**
- Create: `frontend/src/admin/api/payments.ts`
- Modify: `frontend/src/admin/api/orders.ts`, `frontend/src/admin/orders/OrdersPage.tsx`, `frontend/src/admin/orders/orders.test.tsx` (mẫu `order()` thêm `payment`)
- Test: `frontend/src/admin/orders/orders.test.tsx`, `frontend/src/admin/api/payments.test.ts`

**Interfaces:**
- Produces:
  - `type PaymentSummary = { total; paid; refunded; outstanding; refundDue; status: string }` (số nguyên), `PAYMENT_LABEL: Record<string,string>` (5 trạng thái tiếng Việt như spec), `toSummary(api)`.
  - `type PaymentEntry = { id; kind: "thu"|"hoan"; amount; method: "chuyen_khoan"|"tien_mat"; recordedAt; note }`, `type Ledger = { summary: PaymentSummary; entries: PaymentEntry[] }`.
  - `getLedger(orderId: number): Promise<Ledger>`; `recordPayment(orderId: number, input: { requestId: string; kind; amount: number; method; note: string }): Promise<Ledger>`.
  - `AdminOrder.payment: PaymentSummary`.

- [x] **Step 1: Test `payments.test.ts`** (fetch giả): `getLedger` map `refund_due`→`refundDue`, `recorded_at`→`recordedAt`; `recordPayment` gửi `POST` body đúng khóa snake_case (`request_id`, `kind`, `amount`, `method`, `note`).
- [x] **Step 2: Test danh sách** (`orders.test.tsx`): dòng đơn có nhãn "Chưa thanh toán"; đơn `status: "da_huy"` với `payment.refund_due = 399000` có nhãn "Cần hoàn 399.000đ"; đơn `payment.status = "da_dat_coc"` có nhãn "Đã đặt cọc" và không có "Cần hoàn".
- [x] **Step 3: Chạy, thấy FAIL** — `npx vitest run src/admin`.
- [x] **Step 4: Cài đặt** theo Interfaces; `toOrder` map `payment`; thêm cột vào `OrdersPage`.
- [x] **Step 5: Chạy lại PASS**, `npx tsc -b`. TIEN-DO, commit `feat: admin payment summary in order list`.

### Task 2: Phần "Thanh toán" trong ngăn chi tiết

**Files:**
- Create: `frontend/src/admin/orders/PaymentSection.tsx`
- Modify: `frontend/src/admin/orders/OrderDrawer.tsx` (đặt `PaymentSection` thay các dòng "Hình thức/Khách cần chuyển ngay" nếu trùng, giữ tiền hoa/phí giao/tổng)
- Test: `frontend/src/admin/orders/payments.test.tsx`

**Interfaces:**
- Consumes: `getLedger`, `PAYMENT_LABEL` (Task 1); `describeError`.
- Produces: `<PaymentSection order={AdminOrder} onOrderChange={(order: AdminOrder) => void} />`; query key `["admin", "payments", orderId]`.

- [x] **Step 1: Test `payments.test.tsx`** (mở đơn qua `/admin/don-hang` như `orders.test.tsx`; route giả `GET /admin/orders/:id/payments`):
  - hiện 4 số "Tổng", "Đã thu", "Đã hoàn", "Còn phải thu" đúng giá trị và nhãn trạng thái;
  - sổ có 2 dòng (thu chuyển khoản 399.000đ ghi chú "VCB", thu tiền mặt) hiển thị loại, số tiền, hình thức, ghi chú;
  - sổ trống → "Chưa có khoản nào";
  - đơn `da_huy` có `refund_due=399000` → cảnh báo chứa "Đơn đã hủy, cần hoàn 399.000đ cho khách";
  - tải sổ lỗi (500) → thông báo lỗi và nút "Thử lại" gọi lại API; phần "Giao hàng" của ngăn vẫn hiện.
- [x] **Step 2: FAIL** → **Step 3: cài đặt** → **Step 4: PASS**, `npx tsc -b`. TIEN-DO, commit `feat: admin payment ledger view`.

### Task 3: Form ghi thu/hoàn

**Files:**
- Modify: `frontend/src/admin/orders/PaymentSection.tsx`
- Test: `frontend/src/admin/orders/payments.test.tsx` (thêm)

**Interfaces:**
- Consumes: `recordPayment`, `getOrder` (`admin/api/orders.ts`), `newRequestId` (`@/shared/orders/api`).
- Form (nhãn truy cập được): nhóm nút "Loại" (`Thu`, `Hoàn`), ô "Số tiền", ô "Hình thức" (`Chuyển khoản`, `Tiền mặt`), ô "Ghi chú", nút "Ghi vào sổ".

- [x] **Step 1: Viết test** (mỗi test một hành vi):
  - `gợi ý số tiền`: đơn chưa xác nhận (cọc 399.000đ, còn phải thu 1.330.000đ) → "Số tiền" gợi sẵn 399.000; đơn đã cọc → gợi sẵn phần còn phải thu; đơn hủy có `refund_due` → chọn "Hoàn" gợi sẵn đúng số.
  - `ghi cọc`: bấm "Ghi vào sổ" → `POST` đúng body (`kind:"thu"`, `amount:399000`, `method:"chuyen_khoan"`, `request_id` là UUID), sau đó gọi lại `GET /admin/orders/:id` và ngăn hiện trạng thái "Đã xác nhận" mới, danh sách được tải lại (`GET /admin/orders` gọi thêm).
  - `bấm hai lần`: `dblClick` khi API chậm (150ms) chỉ gửi một `POST`.
  - `thử lại sau lỗi mạng`: `POST` đầu trả lỗi mạng (fetch ném), lần bấm sau gửi **cùng** `request_id`; sau khi đổi số tiền rồi bấm, `request_id` **khác**.
  - `server từ chối`: `POST` trả 409 "Số tiền thu vượt phần còn phải thu (100đ)." → cảnh báo có nguyên văn, ô "Số tiền" vẫn giữ giá trị, nút bấm được lại.
  - `kiểm tra số tiền`: để trống, 0, -5, 1.5 → "Nhập số tiền là số nguyên dương." và không có `POST`.
  - `mặc định hình thức`: đơn `dang_giao` → "Tiền mặt" được chọn sẵn; đơn `cho_xac_nhan` → "Chuyển khoản".
  - `hoàn đủ`: sau khi ghi hoàn bằng `refund_due`, API giả trả `refund_due=0` → cảnh báo "cần hoàn" biến mất.
- [x] **Step 2: FAIL** → **Step 3: cài đặt**: `request_id` giữ trong `useRef`, tạo mới khi ghi thành công hoặc khi bất kỳ ô nào đổi; cờ đồng bộ chống bấm đúp (như `LookupPage`); sau thành công `setQueryData` sổ, `onOrderChange(await getOrder(id))`, `invalidateQueries(["admin","orders"])`.
- [x] **Step 4: PASS**; mutation: dùng `newRequestId()` mỗi lần bấm → test thử lại phải FAIL; khôi phục. Chạy toàn bộ `npm test`, `npx tsc -b`, `npm run lint`, `npm run check:split`.
- [x] **Step 5:** TIEN-DO, commit `feat: record payments in admin`.

### Task 4: Chạy thử thật và tài liệu

**Files:** Modify: `docs/TIEN-DO.md`, `frontend/README.md` (mục admin).

- [ ] **Step 1: Chạy thật** (Postgres tạm cổng 5433, backend `uvicorn`, `vite`): đăng nhập admin; khách đặt đơn cọc qua giao diện khách; admin mở đơn → ghi cọc → đơn tự "Đã xác nhận" → thu nốt bằng tiền mặt → "Đã thanh toán đủ"; thử ghi vượt → thấy lỗi nguyên văn; hủy đơn → cảnh báo cần hoàn → ghi hoàn → cảnh báo mất; cột "Thanh toán" trong danh sách đổi theo. Chụp 1280px và 820px.
- [ ] **Step 2:** `npm test` (chạy hai lần nếu có test chập chờn), `tsc`, lint, `check:split`. Expected: xanh, "admin split OK".
- [ ] **Step 3:** Cập nhật TIEN-DO (xong, việc để lại), README; dừng mọi tiến trình đã bật; commit `docs: admin payments ui`.
