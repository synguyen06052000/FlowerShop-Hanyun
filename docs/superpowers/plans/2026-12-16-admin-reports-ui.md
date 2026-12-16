# Giao diện Dashboard và Báo cáo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Hai trang quản trị `/admin/dashboard` và `/admin/bao-cao` trên API báo cáo đã có.

**Architecture:** `src/admin/api/reports.ts` đổi JSON sang kiểu camelCase; `src/admin/reports/` chứa `BarChart`, `DashboardPage`, `ReportsPage`; dùng lại `OrderDrawer`, antd, TanStack Query.

**Spec:** [2026-12-16-admin-reports-ui-design.md](../specs/2026-12-16-admin-reports-ui-design.md)

## Global Constraints

- Không thêm thư viện. Tiền hiện bằng `formatVnd`; ngày bằng `dmy`; lỗi bằng `describeError` + nút "Thử lại".
- Chữ trên giao diện là tiếng Việt. Code quản trị không được vào bundle khách (`npm run check:split`).
- Test trước, thấy FAIL, rồi mới viết code. Cuối mỗi task chạy `npx vitest run src/admin` và commit.

## Review Focus

1. API lỗi → thông báo và "Thử lại", không trang trắng.
2. Toàn số 0 / danh sách rỗng → trang vẫn hiện, biểu đồ không chia cho 0.
3. Báo cáo theo tháng/năm với khoảng dài → bán chạy không lỗi 422.
4. Khoảng ngược (Từ > Đến) → hiện lý do của server.
5. Ghi thu từ Dashboard → số trên Dashboard cập nhật khi đóng ngăn.

### Task 1: Nới khoảng của top-products (backend)
- Modify: `backend/app/reports/router.py`; Test: `backend/tests/test_report_top_products.py`
- [ ] Test: `from=2095-01-01&to=2099-12-31` → 200; `from=2070-01-01&to=2099-01-01` → 422.
- [ ] Dùng `resolve_range("year", …)` (trần 20 năm).

### Task 2: API, định dạng gọn, biểu đồ
- Create: `frontend/src/admin/api/reports.ts`, `reports/BarChart.tsx`, `reports/BarChart.test.tsx`
- Produces: `getDashboard(): Promise<Dashboard>`, `getSummary({granularity, from, to}): Promise<Summary>`, `getTopProducts({from, to, limit}): Promise<TopProducts>`; `compactVnd(n): string`; `<BarChart label data={{label, value}[]} />`.
- [ ] Test: `compactVnd` (0 → "0", 850000 → "850k", 9200000 → "9,2tr", 186400000 → "186,4tr", 1200000000 → "1,2 tỷ"); mỗi cột có nhãn "kỳ: số đầy đủ"; toàn 0 không ra `NaN`.

### Task 3: Dashboard
- Create: `reports/DashboardPage.tsx`, `reports/reports.test.tsx`, `reports/reportFixture.ts`; Modify: `AdminApp.tsx`, `AdminLayout.tsx`, `auth/LoginPage.tsx`, `auth/auth.test.tsx`
- [ ] Test: các thẻ số; "+100% so với hôm qua"; không hiện % khi hôm qua = 0; "Còn 18 phút"; "Xác nhận thu" mở ngăn đơn, đóng thì đọc lại dashboard; rỗng; lỗi + "Thử lại"; `/admin` và đăng nhập vào Dashboard; menu có link Dashboard.

### Task 4: Báo cáo
- Create: `reports/ReportsPage.tsx`; Modify: `AdminApp.tsx`, `AdminLayout.tsx`; Test: `reports/reports.test.tsx`
- [ ] Test: tổng và bảng (kỳ mới nhất trên cùng); đổi sang tháng gửi `granularity=month`, chọn tháng gửi `from=YYYY-MM-01`, `to` = ngày cuối tháng; năm gửi `01-01`/`12-31`; đổi loại kỳ xóa khoảng cũ; bán chạy gọi đúng `from`/`to` server trả; lỗi 422 hiện lý do.

### Task 5: Chạy thử thật và tài liệu
- [ ] `npm test`, `npm run build`, `npm run check:split`, `uv run pytest`.
- [ ] Backend + PostgreSQL tạm + `npm run dev`; xem hai trang trên trình duyệt 1280px và 820px.
- [ ] Cập nhật `docs/TIEN-DO.md`; commit.
