# Nối giao diện khách vào API đơn hàng — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (hoặc làm trực tiếp). Steps dùng checkbox.

**Goal:** Đặt đơn từ giao diện chạy qua backend thật.

**Architecture:** `shared/shop/api.ts` đọc cấu hình và ngày hết chỗ từ API; `shared/orders/api.ts` gửi và đọc đơn; các trang dùng cấu hình qua `useShopConfig`. Server là nơi kiểm tra cuối cùng.

**Tech Stack:** React 19, TanStack Query, Vitest + Testing Library (fetch giả trong `src/test/fakeApi.ts`).

**Spec:** [2026-12-15-connect-orders-design.md](../specs/2026-12-15-connect-orders-design.md)

## Global Constraints

- Lệnh chạy trong `frontend/`. Mỗi task kết thúc với `npm test`, `npm run lint`, `npx tsc -b` đều sạch; task cuối thêm `npm run check:split`.
- Nội dung hiển thị bằng tiếng Việt; câu lỗi của server hiện nguyên văn.
- Cuối mỗi task cập nhật bảng "Nối giao diện vào đơn hàng" trong `docs/TIEN-DO.md`.

## Review Focus

1. Bấm "Đặt đơn" hai lần hoặc gửi lại sau lỗi mạng: một đơn duy nhất (Task 3).
2. Server từ chối (409) giữa chừng: về bước giao hàng kèm đúng lý do, dữ liệu đã nhập còn nguyên (Task 3).
3. Token sai trên trang chuyển khoản: "Không tìm thấy trang", không treo (Task 3).
4. Cọc lệch 1 đồng so với server với tổng lẻ (Task 1).
5. Chưa tải xong cấu hình hoặc API lỗi: màn "Thử lại", không hiện phí giao sai (Task 1).

---

### Task 1: Cấu hình tiệm và ngày hết chỗ từ API

**Files:** `src/shared/shop/api.ts`, `queries.ts`, `src/shared/checkout/pricing.ts`, các trang dùng `SHOP` (Cart, Delivery, Payment, Home, ProductDetail, SiteFooter), `src/test/fakeApi.ts`.

- [x] **Step 1:** Test thất bại: `getShopConfig()` đọc `/shop/config` đúng dạng (giờ, phí, ngân hàng); `getFullDates()` gọi `/shop/full-dates?from=hôm nay&to=+365 ngày`; `orderTotals` cọc tổng lẻ khớp công thức `(tổng×3+5)÷10` (ví dụ tổng 25 → 8); giỏ hàng chờ cấu hình rồi mới hiện phí; API cấu hình lỗi → "Thử lại".
- [x] **Step 2:** Cài đặt: `CONTACT` (hotline, email, địa chỉ), `getShopConfig`, `getFullDates`, `useShopConfig`, `useShop()` (giá trị mặc định cho chân trang, trang chủ, chi tiết mẫu); các trang tính tiền dùng `QueryState` trên `useShopConfig`.
- [x] **Step 3:** `npm test && npm run lint && npx tsc -b` sạch. Commit `feat: shop config and full dates from the API`.

### Task 2: Gửi và đọc đơn qua API

**Files:** `src/shared/orders/api.ts`, `api.test.ts`, `src/test/fakeApi.ts` (thêm `POST /orders`, `GET /orders/by-token/:token`).

- [x] **Step 1:** Test thất bại: `createOrder` gửi `request_id`, hàng gộp, SĐT, `expected_total` đúng body backend; trả `Order` (mã, token, hạn, ngân hàng, `payNow`, `payMode`); 409 → `OrderRejectedError(detail)`; lỗi khác → `ApiError`; `getOrderByToken` 404 → `null`.
- [x] **Step 2:** Cài đặt; `newRequestId()` dùng `crypto.randomUUID` nếu có.
- [x] **Step 3:** `npm test && npm run lint && npx tsc -b` sạch. Commit `feat: place and read orders through the API`.

### Task 3: Trang thanh toán và chuyển khoản dùng đơn thật

**Files:** `PaymentPage.tsx`, `OrderSuccessPage.tsx`, `src/app/router.tsx`, các test trang.

- [x] **Step 1:** Cập nhật test: đặt đơn qua fetch giả; đường dẫn thành công theo `token`; bấm đúp chỉ một `POST`; gửi lại sau lỗi mạng dùng cùng `request_id`; 409 → về bước 2 kèm câu của server; token sai → "Không tìm thấy trang"; thông tin ngân hàng lấy từ đơn; không còn dòng "Dữ liệu mẫu".
- [x] **Step 2:** Cài đặt.
- [x] **Step 3:** `npm test && npm run lint && npx tsc -b` sạch. Commit `feat: checkout places real orders`.

### Task 4: Chạy thử thật và tài liệu

- [x] **Step 1:** Chạy backend (database tạm) + `npm run dev`, nạp mẫu, nhập tài khoản ngân hàng, đặt một đơn trên trình duyệt 1280px và 360px, kiểm tra đơn trong database và trang chuyển khoản.
- [x] **Step 2:** `npm run check:split`, cập nhật `frontend/README.md`, `docs/TIEN-DO.md`. Commit `docs: customer UI places real orders`.
