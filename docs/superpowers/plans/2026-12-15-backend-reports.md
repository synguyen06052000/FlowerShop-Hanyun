# Backend báo cáo và Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin có API đọc cho Dashboard (ảnh chụp hiện tại) và Báo cáo (doanh thu, dòng tiền, bán chạy theo khoảng thời gian), cùng bộ lọc ngày giao cho danh sách đơn.

**Architecture:** Module mới `app/reports` (hàm kỳ thuần, service truy vấn tổng hợp, schemas, router). Mọi số liệu tính lúc đọc bằng `GROUP BY` trên `orders`, `order_lines`, `payments`; không bảng tổng hợp. Chỉ thêm một chỉ mục (`payments.recorded_at`).

**Tech Stack:** như các plan backend trước (FastAPI, SQLAlchemy 2 sync, Alembic, pytest, PostgreSQL). Không thêm thư viện.

**Spec:** [2026-12-15-backend-reports-design.md](../specs/2026-12-15-backend-reports-design.md)

## Global Constraints

- Lệnh chạy trong `backend/`. Test cần PostgreSQL theo `.env`; chưa có thì tạo cụm tạm cổng 5433 và truyền `DATABASE_URL`/`TEST_DATABASE_URL` bằng biến môi trường, không sửa `.env`.
- Tiền là số nguyên VND. Doanh thu = `orders.total` của đơn `hoan_thanh` theo `delivery_date`. Đã thu/đã hoàn = dòng sổ `thu`/`hoan` theo ngày giờ Việt Nam của `recorded_at`. Bán chạy = `sum(qty)` của đơn không `da_huy` theo `delivery_date`.
- Múi giờ cắt ngày: `Asia/Ho_Chi_Minh` (`SHOP_TZ` trong `app/core/shop_time.py`). "Bây giờ" lấy qua `now_vn` import vào `app/reports/service.py` (test tua đồng hồ bằng fixture `clock`), không dùng `datetime.now`.
- Mọi route dưới `/admin/*` dùng `require_admin`; sai dạng hoặc khoảng không hợp lệ → 422; thông báo tiếng Việt.
- Giới hạn khoảng: day ≤ 366 ngày, month ≤ 60 tháng, year ≤ 20 năm; `from`/`to` gồm cả hai đầu.
- "Còn phải thu" và "cần hoàn" dùng cùng công thức `payments.rules.summarize` (đơn chưa hủy: `max(total − net, 0)`; đơn hủy: `max(net, 0)` là cần hoàn); `net = thu − hoan`.
- Cuối mỗi task cập nhật bảng "Backend báo cáo" trong `docs/TIEN-DO.md`; commit kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Làm trên nhánh `backend-reports`.

## Review Focus

1. Giao dịch ghi lúc 23:30 giờ VN ngày 31 phải vào ngày 31 (không phải ngày 1 theo UTC), cả ở báo cáo ngày lẫn tháng (Task 3).
2. Chưa có đơn/dòng sổ nào → mọi số bằng 0, danh sách rỗng, không 500; khoảng ngày vẫn đủ dòng 0 (Task 3, 4, 5).
3. `from > to`, khoảng quá dài, `granularity` lạ, ngày sai dạng → 422 (Task 3, 4).
4. Đơn đã hủy có thu: không vào "còn phải thu" mà vào "cần hoàn"; không vào bán chạy (Task 2, 4).
5. Khách thường hoặc chưa đăng nhập gọi các route admin → 401/403, không lộ số liệu (Task 3–5).
6. Tổng "còn phải thu" của dashboard khớp tổng `payment.outstanding` của `GET /admin/orders` (Task 2).

---

### Task 1: Lọc đơn theo khoảng ngày giao

**Files:**
- Modify: `app/orders/admin_router.py`, `app/orders/service.py` (`list_orders`)
- Test: `tests/test_order_admin.py` (thêm test)

**Interfaces:**
- Produces: `GET /admin/orders?delivery_from=YYYY-MM-DD&delivery_to=YYYY-MM-DD`; `service.list_orders(db, d, status, limit, offset, delivery_from: date | None = None, delivery_to: date | None = None)` (tham số mới có giá trị mặc định, nơi gọi cũ không đổi).

- [ ] **Step 1: Viết test** (dùng `orders_helpers.place`, đơn giao `DAY`=2099-02-12; đặt thêm một đơn giao 2099-02-14 bằng `delivery={"date": "2099-02-14"}`):
  - `test_filter_by_delivery_range`: `delivery_from=2099-02-12&delivery_to=2099-02-13` chỉ trả đơn ngày 12; `delivery_from=2099-02-12&delivery_to=2099-02-14` trả cả hai (gồm hai đầu); chỉ `delivery_from=2099-02-13` trả đơn ngày 14; chỉ `delivery_to=2099-02-12` trả đơn ngày 12.
  - `test_range_conflicts_with_date`: `date=2099-02-12&delivery_from=2099-02-12` → 422.
  - `test_range_backwards_is_rejected`: `delivery_from=2099-02-14&delivery_to=2099-02-12` → 422.
- [ ] **Step 2: Chạy, thấy FAIL** — `uv run pytest tests/test_order_admin.py -q -k "range or delivery"`.
- [ ] **Step 3: Cài đặt.** Router nhận hai `Date | None`; kiểm tra xung đột/ngược chiều ở router (raise `HTTPException(422, ...)` thông báo tiếng Việt); service thêm điều kiện `>=`/`<=` trên `Order.delivery_date`.
- [ ] **Step 4: Chạy lại** cả `tests/test_order_admin.py`, mọi test PASS.
- [ ] **Step 5: Commit** — `feat: filter admin orders by delivery range`; cập nhật TIEN-DO.

---

### Task 2: Nền báo cáo: hàm kỳ, còn phải thu, chỉ mục

**Files:**
- Create: `app/reports/__init__.py`, `app/reports/periods.py`, `app/reports/service.py`, `alembic/versions/0012_payments_recorded_at_index.py`
- Modify: `app/payments/models.py` (`index=True` cho `recorded_at`), `tests/conftest.py` (thêm `"app.reports.service.now_vn"` vào danh sách `target` của fixture `clock`)
- Test: `tests/test_report_periods.py` (thuần), `tests/test_report_receivable.py`

**Interfaces:**
- Produces (`app/reports/periods.py`):
  - `Granularity = Literal["day", "month", "year"]`
  - `class BadRange(ValueError)` (thông báo tiếng Việt)
  - `resolve_range(granularity, start: date | None, end: date | None, today: date) -> tuple[date, date]` — mặc định theo spec (day: 6 ngày trước; month: đầu tháng của 11 tháng trước; year: đầu năm của 4 năm trước; `end` mặc định `today`); ném `BadRange` nếu `start > end` hoặc quá dài.
  - `period_key(granularity, d: date) -> str` (`YYYY-MM-DD` / `YYYY-MM` / `YYYY`)
  - `period_keys(granularity, start, end) -> list[str]` — mọi kỳ chạm khoảng, tăng dần, không trùng.
- Produces (`app/reports/service.py`): `receivable(db: Session) -> tuple[int, int]` = `(outstanding, refund_due)`; `local_day_bounds(start: date, end: date) -> tuple[datetime, datetime]` = nửa mở `[00:00 start, 00:00 end+1)` theo `SHOP_TZ`.

- [ ] **Step 1: Test thuần `test_report_periods.py`**:
  - `resolve_range("day", None, None, date(2026,12,14)) == (date(2026,12,8), date(2026,12,14))`; month → `(date(2026,1,1), date(2026,12,14))`; year → `(date(2022,1,1), date(2026,12,14))`.
  - `from > to`, day 367 ngày, month 61 tháng, year 21 năm → `BadRange`; day đúng 366 ngày thì được.
  - `period_keys("month", date(2026,11,20), date(2027,1,3)) == ["2026-11","2026-12","2027-01"]`; `period_keys("day", d, d)` một phần tử; `period_keys("year", date(2025,6,1), date(2026,2,1)) == ["2025","2026"]`.
- [ ] **Step 2: Test `test_report_receivable.py`** (fixtures `admin_client`, `bank`, `clock`, `create_product`; ghi sổ bằng `POST /admin/orders/{id}/payments`):
  - Chưa có đơn → `receivable(db) == (0, 0)`.
  - Đặt hai đơn (tổng mỗi đơn 680000, dùng `place`): đơn A thu 204000 (tự xác nhận); đơn B không thu → `(680000−204000) + 680000`, `refund_due 0`.
  - Hủy đơn A qua `POST /admin/orders/{id}/status {"status":"da_huy"}` → đơn A bỏ khỏi outstanding, `refund_due = 204000`; hoàn 204000 → `refund_due = 0`.
  - `test_receivable_matches_order_list`: sau chuỗi trên, `receivable(db)[0] == sum(o["payment"]["outstanding"] for o in GET /admin/orders)` và `[1] == sum(refund_due)`.
- [ ] **Step 3: Chạy, thấy FAIL** (lỗi import `app.reports`).
- [ ] **Step 4: Cài đặt** `periods.py` (thuần, `calendar`/`date` chuẩn); `service.receivable`: một truy vấn con `net` theo đơn (`sum(case thu +amount, hoan −amount)`, `coalesce` 0) join `orders`, rồi `sum(greatest(total − net, 0))` cho đơn chưa hủy và `sum(greatest(net, 0))` cho đơn `da_huy`; `local_day_bounds` dùng `datetime.combine(..., tzinfo=SHOP_TZ)`. Thêm `index=True` cho `Payment.recorded_at`, sinh migration `0012` bằng `uv run alembic revision --autogenerate -m "payments recorded_at index"` rồi đổi tên file/`revision` thành `0012` theo mẫu các migration cũ.
- [ ] **Step 5: Chạy** `uv run pytest tests/test_report_periods.py tests/test_report_receivable.py -q` → PASS; `uv run alembic upgrade head && uv run alembic check` không còn thay đổi.
- [ ] **Step 6: Commit** — `feat: report periods and receivable totals`; cập nhật TIEN-DO (tạo bảng "Backend báo cáo").

---

### Task 3: `GET /admin/reports/summary`

**Files:**
- Create: `app/reports/schemas.py`, `app/reports/router.py`
- Modify: `app/reports/service.py`, `app/main.py` (`include_router`)
- Test: `tests/test_report_summary.py`

**Interfaces:**
- Consumes: `resolve_range`, `period_keys`, `period_key`, `BadRange`, `local_day_bounds`, `receivable` (Task 2).
- Produces:
  - `service.summary(db, granularity, start: date, end: date) -> SummaryOut`.
  - Schemas (`schemas.py`): `ReceivableOut(outstanding: int, refund_due: int)`; `SummaryRow(period: str, orders_done: int, revenue: int, paid: int, refunded: int)`; `SummaryTotals(orders_done, revenue, paid, refunded, net_cashflow: int)`; `SummaryOut(granularity, from_: date alias "from", to: date, rows: list[SummaryRow], totals: SummaryTotals, receivable: ReceivableOut)` (dùng `Field(alias="from")` và `response_model_by_alias=True`).
  - Route `GET /admin/reports/summary?granularity=day&from=&to=`; `granularity` mặc định `day`; `BadRange` → 422 (`HTTPException`).

- [ ] **Step 1: Viết test** (trên `shop` fixture như `test_order_payment_summary.py`: `admin_client`, `bank`, `clock`; mọi đơn đặt lúc `clock.now = NOW` (2099-02-10 10:00 VN), giao 12/02 hoặc ngày khác; tổng đơn 680000):
  - `test_revenue_by_delivery_day`: hai đơn giao 12/02, một đơn giao 13/02; thu cọc để tự xác nhận rồi `POST status hoan_thanh` cho hai đơn 12/02 và đơn 13/02; thêm một đơn 12/02 chỉ xác nhận (chưa hoàn thành); báo cáo `day` 11/02–14/02 → bốn dòng, 12/02: `orders_done 2, revenue 1360000`; 13/02: `1, 680000`; 11/02 và 14/02 bằng 0; `totals.orders_done 3, revenue 2040000`.
  - `test_cashflow_by_recorded_day`: `clock.now` = 2099-02-10 23:30 VN, thu 204000 → ngày `2099-02-10` (không phải 11); `clock.now` = 2099-02-11 00:10, thu 476000 → ngày 11; hoàn 100000 ở ngày 11 → `refunded 100000`; `net_cashflow = paid − refunded` trong `totals`.
  - `test_month_and_year_granularity`: cùng dữ liệu, `granularity=month&from=2099-01-01&to=2099-03-31` → ba kỳ `2099-01`, `2099-02`, `2099-03`, tất cả tiền nằm ở `2099-02`; `year` → một dòng `2099`.
  - `test_month_boundary_vn_time`: thu lúc 2099-01-31 23:30 VN → kỳ `2099-01`; thu lúc 2099-02-01 00:30 VN → kỳ `2099-02` (Review Focus 1).
  - `test_empty_report_is_zeros`: chưa có dữ liệu → có đủ dòng (7 dòng với mặc định), mọi số 0, `receivable == {"outstanding": 0, "refund_due": 0}`.
  - `test_receivable_is_a_snapshot`: khoảng báo cáo không chứa đơn nào vẫn trả `receivable.outstanding` > 0 nếu còn đơn nợ.
  - `test_bad_ranges_are_422`: `from > to`; `granularity=week`; `from=abc`; day dài 400 ngày.
  - `test_requires_admin`: chưa đăng nhập → 401; khách thường (`make_user` không admin) → 403.
- [ ] **Step 2: Chạy, thấy FAIL** — `uv run pytest tests/test_report_summary.py -q` (404 / import).
- [ ] **Step 3: Cài đặt** `service.summary`: hai truy vấn nhóm theo kỳ — doanh thu: `Order` có `status == DONE`, `delivery_date` trong `[start, end]`, nhóm theo `date_trunc(unit, delivery_date)`; dòng tiền: `Payment` có `recorded_at` trong `local_day_bounds`, nhóm theo `date_trunc(unit, func.timezone('Asia/Ho_Chi_Minh', recorded_at))` với `sum(case kind)`; ghép lên `period_keys` (kỳ thiếu = 0), khóa kỳ lấy từ `period_key(granularity, ngày_trả_về)`. Khoảng `start..end` cắt ở đầu/cuối ngày, không cắt kỳ tháng/năm theo lịch (kỳ đầu/cuối chỉ chứa phần nằm trong khoảng).
- [ ] **Step 4: Chạy lại** → PASS; chạy `uv run pytest -q` toàn bộ.
- [ ] **Step 5: Commit** — `feat: admin revenue and cashflow report`; cập nhật TIEN-DO.

---

### Task 4: `GET /admin/reports/top-products`

**Files:**
- Modify: `app/reports/schemas.py`, `app/reports/service.py`, `app/reports/router.py`
- Test: `tests/test_report_top_products.py`

**Interfaces:**
- Consumes: `resolve_range("day", ...)`-style kiểm tra khoảng (`BadRange`), `Order`, `OrderLine`.
- Produces:
  - `TopProductOut(product_id: int, name: str, qty: int, share: float, revenue: int)`; `TopProductsOut(from_: date alias "from", to: date, total_qty: int, items: list[TopProductOut])`.
  - `service.top_products(db, start: date, end: date, limit: int) -> TopProductsOut`.
  - Route `GET /admin/reports/top-products?from=&to=&limit=` (`limit` 1–50, mặc định 10; mặc định `from` = ngày 1 của tháng hiện tại giờ VN, `to` = hôm nay; `from > to` hoặc dài hơn 366 ngày → 422).

- [ ] **Step 1: Viết test** (hai mẫu A, B qua `create_product`; đặt đơn nhiều dòng bằng `items=[...]` của `order_payload`/`place`; `delivery` ngày khác nhau):
  - `test_ranking_by_qty_and_revenue`: đơn 1 có A×3 (size `vua` 650000) và B×1 (`nho` 480000); đơn 2 có A×2 → A: `qty 5, revenue 3250000`, B: `qty 1, revenue 480000`; `total_qty 6`; A đứng trước; `share` của A = `0.8333` (làm tròn 4 số lẻ).
  - `test_cancelled_orders_are_excluded`: hủy đơn 2 → A `qty 3`, `total_qty 4`.
  - `test_range_uses_delivery_date`: đơn giao 12/02 nằm ngoài `from=2099-02-13&to=2099-02-20` → `items == []`, `total_qty == 0`.
  - `test_limit_keeps_total_qty_of_all`: `limit=1` → một item, `share` vẫn tính trên toàn khoảng (`total_qty` không đổi).
  - `test_tie_orders_by_product_id`: hai mẫu cùng qty → mẫu `id` nhỏ trước.
  - `test_defaults_and_422`: không tham số → 200 (đồng hồ `clock` ở 2099-02-10, đơn giao 12/02 nằm ngoài "từ 1/2 đến 10/02" nên rỗng); `limit=0`, `limit=51`, `from > to` → 422; chưa đăng nhập → 401.
- [ ] **Step 2: Chạy, thấy FAIL.**
- [ ] **Step 3: Cài đặt** truy vấn: join `OrderLine`↔`Order`, `status != da_huy`, `delivery_date` trong khoảng, nhóm theo `product_id`, `sum(qty)`, `sum(unit_price*qty)`, sắp `qty desc, product_id`; tên lấy từ `product_name` của dòng có `OrderLine.id` lớn nhất của sản phẩm (truy vấn con `max(id)` hoặc `distinct on`); `total_qty` là tổng cả khoảng (truy vấn riêng, không cắt theo `limit`); `share = round(qty / total_qty, 4)`.
- [ ] **Step 4: Chạy lại** → PASS.
- [ ] **Step 5: Commit** — `feat: admin top products report`; cập nhật TIEN-DO.

---

### Task 5: `GET /admin/dashboard`

**Files:**
- Modify: `app/reports/schemas.py`, `app/reports/service.py`, `app/reports/router.py` (thêm `dashboard_router` với prefix `/admin/dashboard`), `app/main.py`
- Test: `tests/test_dashboard.py`

**Interfaces:**
- Consumes: `receivable`, `summary` hoặc các truy vấn doanh thu/dòng tiền của Task 3 (tách hàm dùng chung nếu cần: `revenue_by_period`, `cashflow_by_period`), `top_products` (Task 4).
- Produces: `service.dashboard(db, now: datetime) -> DashboardOut` với schema đúng spec (`as_of`, `delivery_today{total,done}`, `open_by_status` (đủ bốn khóa, thiếu = 0), `last_7_days{hoan_thanh,da_huy}`, `revenue{today,yesterday,month}`, `cashflow_month{paid,refunded,refund_count}`, `receivable`, `revenue_7_days` (đủ 7 phần tử `{date, revenue}`), `expiring`, `top_products_month`); route `GET /admin/dashboard`.

- [ ] **Step 1: Viết test** (dùng `clock` để đặt "hôm nay"; tạo đơn lúc `clock.now = NOW`, hoàn tất bước đặt/xác nhận/thu rồi tua `clock.now` tới ngày cần xem; đơn giao hôm nay = `2099-02-12`, tức `clock.now = 2099-02-12 15:00 VN`):
  - `test_empty_dashboard`: DB trống → mọi số 0, `open_by_status` đủ bốn khóa bằng 0, `revenue_7_days` đúng 7 phần tử kết thúc hôm nay, `expiring == []`, `top_products_month == []`.
  - `test_today_counts_and_revenue`: ba đơn giao 12/02 (hai `hoan_thanh`, một `dang_chuan_bi`), một đơn giao 12/02 đã hủy, một đơn giao 13/02 `da_xac_nhan` → `delivery_today == {total: 3, done: 2}` (hủy không tính); `revenue.today = 1360000`; `open_by_status` đếm đơn mở mọi ngày giao (`dang_chuan_bi: 1, da_xac_nhan: 1`); `last_7_days == {hoan_thanh: 2, da_huy: 1}`.
  - `test_yesterday_and_month_revenue`: một đơn `hoan_thanh` giao 11/02 → `revenue.yesterday = 680000`; `revenue.month` cộng mọi đơn hoàn thành giao từ ngày 1 tháng 2 đến hôm nay, không tính ngày mai trở đi; `revenue_7_days` có đúng giá trị ở ngày 11 và 12.
  - `test_cashflow_month`: thu ở tháng 2 và một khoản thu ghi ở tháng 1 (tua đồng hồ tới 2099-01-20 khi ghi) → `cashflow_month.paid` chỉ tính tháng 2; hai dòng hoàn trong tháng → `refunded` đúng tổng, `refund_count == 2`.
  - `test_receivable_matches_orders_list`: `dashboard.receivable.outstanding == sum(payment.outstanding)` của `GET /admin/orders` (Review Focus 6).
  - `test_expiring_orders`: hai đơn `cho_xac_nhan` chưa thu (đặt lúc khác nhau, hạn khác nhau) và một đơn đã thu cọc (đã xác nhận) → `expiring` chỉ gồm hai đơn chưa thu, hạn sớm trước; `amount_due` = `deposit_amount` (204000) với đơn cọc và `total` với đơn `pay_mode="full"`; đơn đã qua hạn nhưng chưa quét → `seconds_left == 0`; không quá 5 phần tử.
  - `test_top_products_month_excludes_cancelled`: có một đơn hủy → không vào `top_products_month`; tối đa 5 mẫu.
  - `test_dashboard_requires_admin`: 401 / 403.
- [ ] **Step 2: Chạy, thấy FAIL.**
- [ ] **Step 3: Cài đặt** `dashboard(db, now)`: `today = now.astimezone(SHOP_TZ).date()`; tái dùng truy vấn doanh thu/dòng tiền của Task 3 cho khoảng `today−6..today` và `đầu tháng..today`; đếm đơn bằng một truy vấn nhóm theo `status` cho từng nhóm; `expiring` = đơn `PENDING` không có dòng `payments` (`~exists`), `order_by payment_deadline`, `limit 5`, `seconds_left = max(int((deadline − now).total_seconds()), 0)`; `top_products_month` = `top_products(db, đầu_tháng, today, 5).items`. Giữ số truy vấn cố định (không N+1).
- [ ] **Step 4: Chạy** `uv run pytest -q` toàn bộ → PASS (số test trước đó + mới, không test cũ nào hỏng).
- [ ] **Step 5: Commit** — `feat: admin dashboard`; cập nhật TIEN-DO.

---

### Task 6: Chạy thử thật và tài liệu

**Files:**
- Modify: `docs/TIEN-DO.md`, `backend/README.md` (nếu có mục API admin)

- [ ] **Step 1:** Dựng PostgreSQL tạm (như các đợt trước), `uv run alembic upgrade head`, `uv run python -m app.cli seed-sample`, tạo admin, chạy `uvicorn app.main:app --port 8000`.
- [ ] **Step 2:** Đăng nhập admin bằng `curl`/Swagger; đặt vài đơn qua `POST /orders`, ghi thu/hoàn, đổi trạng thái; gọi `/admin/dashboard`, `/admin/reports/summary?granularity=day|month|year`, `/admin/reports/top-products`, `/admin/orders?delivery_from=&delivery_to=` và đối chiếu bằng tay với dữ liệu vừa tạo (doanh thu = tổng đơn hoàn thành; còn phải thu khớp danh sách đơn).
- [ ] **Step 3:** Chạy `EXPLAIN` cho truy vấn dòng tiền với ~vài nghìn dòng sổ sinh bằng script tạm (trong thư mục scratchpad, không commit) và xác nhận dùng chỉ mục `recorded_at`; ghi kết quả vào nhật ký.
- [ ] **Step 4:** `uv run pytest -q` toàn bộ PASS, `uv run alembic check` sạch, tắt server và PostgreSQL tạm.
- [ ] **Step 5:** Cập nhật `docs/TIEN-DO.md`: bảng "Backend báo cáo" (6 task xong), hàng "Backend 6" trong "Các plan sắp tới" (xong, tự review), mục "Việc để lại" (giao diện Dashboard/Báo cáo, "% đúng giờ", báo cáo theo khách, xuất file) và dòng nhật ký có số test. Commit — `docs: backend reports done`.
