# Backend Orders (Part A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Backend nhận đơn thật, giữ đúng giới hạn ngày, tự hủy đơn quá hạn, cho khách tra cứu và hủy, cho admin xử lý.

**Architecture:** Module mới `app/orders` (models, schemas, service, router, admin_router, scheduler). Mọi thao tác đổi số chỗ của một ngày (đặt đơn, đổi trạng thái, hủy) giữ advisory lock theo ngày giao trong suốt transaction. Đơn quá hạn được coi là đã hủy ngay khi đọc số chỗ; APScheduler chỉ ghi lại trạng thái.

**Tech Stack:** như các plan trước, thêm `apscheduler` (`uv add apscheduler`).

**Spec:** [2026-12-15-backend-orders-design.md](../specs/2026-12-15-backend-orders-design.md)

## Global Constraints

- Lệnh chạy trong `backend/`. Test cần PostgreSQL theo `.env`; nếu chưa có thì tạo cụm tạm như các plan trước (cổng 5433), xong tắt và trả `.env` về như cũ.
- Trạng thái (mã lưu DB): `cho_xac_nhan`, `da_xac_nhan`, `dang_chuan_bi`, `dang_giao`, `hoan_thanh`, `da_huy`.
- Hình thức trả: `deposit`, `full`. `deposit_amount = (total * 3 + 5) // 10`.
- Giờ nghiệp vụ Việt Nam; dùng `app/core/shop_time.py` (`has_at_least_24h_before`, `is_within_hours`, `payment_deadline`, `now_vn`). Code trong `app/orders` lấy "bây giờ" qua `now_vn`, không qua `datetime.now`.
- Thông báo lỗi tiếng Việt, `snake_case`. Lỗi nghiệp vụ → 409; dữ liệu sai dạng → 422; không thấy → 404. `/admin/*` dùng `require_admin`.
- Model mới thêm `app.orders.models` vào `alembic/env.py`. Sau mỗi migration `uv run alembic upgrade head && uv run alembic check` phải báo không còn thay đổi.
- PUT thay toàn bộ thì bắt buộc mọi trường (bài học từ review catalog).
- Cuối mỗi task cập nhật bảng "Backend đơn hàng" trong `docs/TIEN-DO.md`.

## Review Focus

1. Hai khách đặt suất cuối cùng cùng lúc: đúng một người được (Task 3).
2. Một đơn gửi lại do mạng chập chờn (cùng `request_id`), kể cả khi ngày vừa hết chỗ: trả đơn cũ, không tạo thêm, không báo hết chỗ (Task 2, 3).
3. Admin bấm "Đã xác nhận" đúng lúc đơn quá hạn: từ chối, đơn thành đã hủy (Task 5).
4. Đoán mã đơn kèm số của người nhận, hoặc sai số: cùng một câu trả lời 404 (Task 4).
5. Dữ liệu cực đoan (số lượng 0 hoặc 100, ngày năm 9999, NUL trong lời nhắn, 1000 dòng hàng): 422 hoặc 409, không 500 (Task 2).

---

## File Structure

```
backend/app/orders/
  models.py        # Order, OrderLine, OrderStatusHistory, hằng trạng thái
  schemas.py
  pricing.py       # order_totals
  capacity.py      # khóa theo ngày, đếm đơn còn hiệu lực, ngày hết chỗ
  service.py       # đặt đơn, tra cứu, đổi trạng thái, hủy, tự hủy
  router.py        # /orders/*, /me/orders
  admin_router.py  # /admin/orders/*
  scheduler.py     # quét mỗi phút
backend/tests/
  orders_helpers.py, test_shop_config.py, test_order_place.py, test_order_capacity.py,
  test_order_customer.py, test_order_admin.py, test_order_expiry.py
```

---

### Task 1: Cấu hình phí giao và tài khoản ngân hàng

**Files:**
- Modify: `app/shop/{models,schemas,router}.py`, `tests/test_shop_settings.py`
- Create: `alembic/versions/0009_shop_payment.py`, `tests/test_shop_config.py`

**Interfaces:**
- Produces:
  - `ShopSettings` thêm `shipping_fee: int`, `bank_name`, `bank_account_number`, `bank_account_holder` (str ≤120). Migration: phí 30000, ba trường ngân hàng là chuỗi rỗng.
  - `SettingsBody` thêm bốn trường, đều bắt buộc; `shipping_fee` 0..10_000_000.
  - `GET /shop/config` (công khai) → `{delivery_open, delivery_close, working_open, working_close, shipping_fee, bank: {name, account_number, account_holder}}`.

- [x] **Step 1: Viết test thất bại:** giá trị mặc định của `GET /shop/config`; admin PUT đổi phí và ngân hàng rồi `GET /shop/config` thấy giá trị mới; phí âm hoặc thiếu trường → 422; cập nhật `DEFAULTS` trong `test_shop_settings.py` cho đủ bốn trường.
- [x] **Step 2: Chạy** `uv run pytest tests/test_shop_config.py tests/test_shop_settings.py -q` — Expected: FAIL.
- [x] **Step 3: Cài đặt** và migration `0009` (cột có `server_default` để dòng sẵn có hợp lệ).
- [x] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.
- [x] **Step 5: Commit** `feat: shipping fee and bank account settings`

---

### Task 2: Đặt đơn

**Files:**
- Create: `app/orders/{__init__,models,schemas,pricing,service,router}.py`, `alembic/versions/0010_orders.py`, `tests/orders_helpers.py`, `tests/test_order_place.py`
- Modify: `app/main.py`, `alembic/env.py`, `tests/conftest.py`

**Interfaces:**
- Consumes: `optional_user`, `normalize_email`, `normalize_phone` (auth); `get_effective_day`, `get_settings_row` (`app/shop/service.py`); `Product`, `SIZE_NAMES` (catalog).
- Produces:
  - `Order(id, code str(12) unique, access_token str(43) unique, request_id UUID unique, user_id FK users SET NULL nullable, status str(16), delivery_date date, delivery_time time, recipient_name str(120), recipient_phone str(10), address str(300), card_message str(300), orderer_name str(120), orderer_phone str(10), orderer_email str(320), note str(500), pay_mode str(8), items_total int, shipping_fee int, total int, deposit_amount int, placed_at timestamptz, payment_deadline timestamptz)`; chỉ mục `(delivery_date, status)`.
  - `OrderLine(id, order_id FK CASCADE, product_id FK products RESTRICT, size_code str(3), product_name str(120), size_name str(20), unit_price int, qty int)`.
  - `OrderStatusHistory(id, order_id FK CASCADE, old_status nullable, new_status, changed_at, actor str(8) trong {khach, admin, he_thong}, actor_id FK users SET NULL nullable)`.
  - `pricing.order_totals(line_totals: list[int], shipping_fee: int) -> Totals(items_total, shipping_fee, total, deposit_amount)`.
  - `PlaceOrderIn`: `{request_id: UUID, items: [{product_id, size: nho|vua|lon, qty 1..99}] (1..50), delivery: {date, time "HH:MM", name, phone, address, card ""}, orderer: {name, phone, email, note ""}, pay_mode, expected_total: int}`. Số điện thoại bỏ khoảng trắng rồi `normalize_phone`; dòng trùng (mẫu, cỡ) được cộng lại.
  - `OrderOut`: `{code, token, status, placed_at, payment_deadline, delivery{...}, orderer{...}, lines: [{product_name, size_name, unit_price, qty}], totals{items_total, shipping_fee, total, deposit_amount}, pay_mode, pay_now, bank{name, account_number, account_holder}, can_cancel, timeline: [{status, at}]}`.
  - `POST /orders` → 201 `OrderOut` (gửi lại cùng `request_id` → 200 đơn cũ). `GET /orders/by-token/{token}` → `OrderOut` | 404 `"Không tìm thấy đơn hàng"`.
  - `service.place_order(db, data: PlaceOrderIn, user: User | None) -> tuple[Order, bool]` (bool: vừa tạo).
  - Từ chối (409), đúng nguyên văn: `"Tiệm chưa cấu hình tài khoản nhận tiền, vui lòng liên hệ tiệm."`; `"<tên mẫu> không còn bán."` (ẩn, không có, hoặc không có cỡ đó → không có tên thì `"Sản phẩm không còn bán."`); `"Vui lòng chọn giờ nhận trong khung HH:MM – HH:MM."`; `"Cần đặt trước ít nhất 24 giờ so với giờ nhận."`; `"Chỉ nhận đặt trước tối đa 1 năm."`; `"Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng."`.
  - `tests/orders_helpers.py`: `NOW = 2099-02-10 10:00 +07`, `DAY = "2099-02-12"`, `order_payload(product, **overrides) -> dict` (1 bó cỡ `vua`, giờ 09:00, `expected_total` 680000 với phí 30000). `conftest.py`: fixture `clock` thay `app.orders.service.now_vn` (đổi được giờ), fixture `bank` đặt tài khoản ngân hàng, fixture `shop_ready(create_product, bank, clock)`.

- [x] **Step 1: Viết test thất bại** trong `test_order_place.py`: tạo đơn khách vãng lai (tổng 680000, cọc 204000, `pay_now` theo `pay_mode`, hạn thanh toán 12:00 ngày đặt, mã khớp `HY990210[2-9A-HJ-NP-Z]{4}`, lịch sử một dòng `cho_xac_nhan` bởi `khach`); đơn của người đã đăng nhập gắn `user_id`; đổi giá sản phẩm sau đó đơn cũ giữ giá; mỗi lý do từ chối ở trên (tham số hóa); giờ đúng 24 tiếng được nhận; gửi lại cùng `request_id` → 200, cùng mã, database một đơn; `by-token` đúng và sai; đầu vào cực đoan (Review Focus 5) → 422 hoặc 409.
- [x] **Step 2: Chạy** `uv run pytest tests/test_order_place.py -q` — Expected: FAIL.
- [x] **Step 3: Cài đặt** và migration `0010`. Mã đơn: `secrets.choice` trên `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, trùng thì sinh lại; `access_token = secrets.token_urlsafe(32)`.
- [x] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.
- [x] **Step 5: Commit** `feat: place orders with server-side pricing and schedule rules`

---

### Task 3: Giới hạn theo ngày

**Files:**
- Create: `app/orders/capacity.py`, `tests/test_order_capacity.py`
- Modify: `app/orders/service.py`, `app/shop/router.py`

**Interfaces:**
- Consumes: `product_limits(db, date) -> dict[int, int]` (`app/catalog/service.py`), `get_effective_day(db, date).order_limit`.
- Produces:
  - `capacity.lock_day(db, d: date) -> None`: `pg_advisory_xact_lock(<hằng nhóm>, d.toordinal())`.
  - `capacity.active_orders(d: date, now)`: điều kiện SQL "còn hiệu lực" (spec).
  - `capacity.order_count(db, d, now) -> int`; `capacity.ordered_qty(db, d, now) -> dict[int, int]`.
  - `capacity.full_dates(db, start: date, end: date, now) -> list[date]` (số đơn ≥ giới hạn, kể cả giới hạn 0).
  - `GET /shop/full-dates?from=YYYY-MM-DD&to=YYYY-MM-DD` → `{"dates": [...]}`; `to < from` hoặc quá 366 ngày → 422.
  - Từ chối (409): `"Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác."`; `"<tên> không nhận đặt trong ngày này, vui lòng chọn ngày khác."` (giới hạn 0); `"<tên> chỉ còn nhận <n> bó trong ngày này."`.

- [x] **Step 1: Viết test thất bại:** đủ giới hạn đơn thì đơn sau bị từ chối và `full-dates` có ngày đó; giới hạn mẫu cộng dồn qua nhiều đơn và nhiều cỡ; đơn đã hủy hoặc quá hạn không còn chiếm chỗ; đơn đã xác nhận vẫn chiếm chỗ dù quá hạn; gửi lại `request_id` khi ngày vừa đầy → 200 đơn cũ; hai luồng trên kết nối thật tranh suất cuối → đúng một thành công (theo mẫu `tests/test_concurrency.py`, tự dọn dữ liệu).
- [x] **Step 2: Chạy** `uv run pytest tests/test_order_capacity.py -q` — Expected: FAIL.
- [x] **Step 3: Cài đặt.** `place_order`: tìm `request_id` trước; khóa ngày; tìm `request_id` lại; lấy `now` **sau khi** có khóa; kiểm tra rồi chèn trong cùng transaction.
- [x] **Step 4: Chạy** `uv run pytest -q` — Expected: tất cả pass.
- [x] **Step 5: Commit** `feat: daily order and product capacity`

---

### Task 4: Khách tra cứu, xem lịch sử và hủy đơn

**Files:**
- Modify: `app/orders/{schemas,service,router}.py`
- Create: `tests/test_order_customer.py`

**Interfaces:**
- Consumes: `capacity.lock_day`, `OrderOut`.
- Produces:
  - `POST /orders/lookup` `{code, contact}` → `OrderOut`; `contact` là SĐT hoặc email người đặt; mã không phân biệt hoa thường; mọi trường hợp không khớp → 404 `"Không tìm thấy đơn hàng"`.
  - `GET /me/orders` (cần đăng nhập) → `list[OrderOut]`, mới nhất trước.
  - `POST /orders/by-token/{token}/cancel` → `OrderOut`. Không đủ 24 giờ → 409 `"Đã quá hạn hủy đơn (trước giờ giao ít nhất 24 giờ)."`; đã hủy hoặc hoàn thành → 409 `"Đơn này không hủy được nữa."`.
  - `timeline`: lần gần nhất đạt mỗi trạng thái, chỉ những trạng thái không vượt quá trạng thái hiện tại; đơn đã hủy gồm `cho_xac_nhan` và `da_huy`. Không lộ người thực hiện.

- [x] **Step 1: Viết test thất bại:** tra cứu bằng SĐT (kể cả `+84`) và email khác hoa thường; số người nhận, số sai, mã sai → 404 giống nhau; `/me/orders` chỉ đơn của mình, chưa đăng nhập 401; hủy đúng 24 giờ được, kém 1 phút bị từ chối; hủy hai lần → 409; hủy xong chỗ được giải phóng; `timeline` và `can_cancel`.
- [x] **Step 2: Chạy** `uv run pytest tests/test_order_customer.py -q` — Expected: FAIL.
- [x] **Step 3: Cài đặt.** Hủy: khóa ngày rồi đọc lại đơn với `with_for_update`.
- [x] **Step 4: Chạy** `uv run pytest -q` — Expected: tất cả pass.
- [x] **Step 5: Commit** `feat: customer order lookup, history and cancellation`

---

### Task 5: Admin xử lý đơn

**Files:**
- Create: `app/orders/admin_router.py`, `tests/test_order_admin.py`
- Modify: `app/orders/{schemas,service}.py`, `app/main.py`

**Interfaces:**
- Produces:
  - `GET /admin/orders?date=&status=&limit=(1..200, mặc định 50)&offset=` → sắp theo ngày giao, giờ giao.
  - `GET /admin/orders/{id}` → `OrderOut` + `{id, user_id, history: [{old_status, new_status, changed_at, actor, actor_id}]}`.
  - `POST /admin/orders/{id}/status` `{status}` → `AdminOrderOut`. 409: đơn đã hủy `"Đơn đã hủy, không đổi trạng thái được."`; lùi về `cho_xac_nhan` `"Không chuyển đơn về Chờ xác nhận được."`; đơn quá hạn thanh toán `"Đơn đã quá hạn thanh toán và được hủy."` (đồng thời ghi đơn thành `da_huy`). Đặt lại đúng trạng thái hiện tại → 200, không thêm lịch sử.
  - `PUT /admin/orders/{id}/shipping-fee` `{shipping_fee: 0..10_000_000}` → tính lại `total`, `deposit_amount`; đơn đã hủy → 409.
  - `service.set_status(db, order_id, status, actor_id) -> Order`.

- [ ] **Step 1: Viết test thất bại:** mỗi hành vi ở trên, gồm bỏ bước, lùi một bước, hủy đơn đã hoàn thành, lịch sử ghi đúng `actor_id`; Review Focus 3; khách thường → 403.
- [ ] **Step 2: Chạy** `uv run pytest tests/test_order_admin.py -q` — Expected: FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy** `uv run pytest -q` — Expected: tất cả pass.
- [ ] **Step 5: Commit** `feat: admin order management with status history`

---

### Task 6: Tự hủy đơn quá hạn

**Files:**
- Create: `app/orders/scheduler.py`, `tests/test_order_expiry.py`
- Modify: `app/orders/service.py`, `app/main.py`, `app/core/config.py`, `.env.example`, `docs/TIEN-DO.md`, `pyproject.toml`

**Interfaces:**
- Produces:
  - `service.expire_unpaid_orders(db, now: datetime) -> int`: đơn `cho_xac_nhan` có `payment_deadline <= now` → `da_huy`, lịch sử `actor="he_thong"`; chạy lại không đổi gì.
  - `Settings.scheduler_enabled: bool = True` (`SCHEDULER_ENABLED`).
  - `scheduler.run_once() -> None` (mở session riêng, ghi log số đơn đã hủy, không ném lỗi); `create_app` gắn lifespan chạy `BackgroundScheduler` mỗi 60 giây khi bật.

- [ ] **Step 1: Viết test thất bại:** đơn đúng hạn bị hủy, trước hạn 1 phút thì không; đơn đã xác nhận không bị; gọi lại trả 0; với `scheduler_enabled=True`, `with TestClient(app)` khởi động và tắt được scheduler; `False` thì không tạo; `run_once` gặp lỗi database chỉ ghi log.
- [ ] **Step 2: Chạy** `uv run pytest tests/test_order_expiry.py -q` — Expected: FAIL.
- [ ] **Step 3: Cài đặt.** Khóa từng đơn (`with_for_update(skip_locked=True)`), không cần khóa ngày vì hủy chỉ giải phóng chỗ.
- [ ] **Step 4: Chạy** `uv run pytest -q`, rồi chạy `uv run uvicorn app.main:app --port 8000` và đặt một đơn qua API — Expected: tất cả pass; log không có lỗi scheduler.
- [ ] **Step 5: Cập nhật** `docs/TIEN-DO.md`; **Commit** `feat: auto-cancel unpaid orders`

---

## Ghi chú cho plan nối giao diện và triển khai (không làm ở plan này)

- Giao diện gửi `request_id` (UUID tạo một lần cho mỗi lần đặt), `expected_total`; trang thành công đi theo `token`.
- Lịch chọn ngày dùng `/shop/full-dates`, phí và ngân hàng dùng `/shop/config`.
- Scheduler chạy trong tiến trình web: chạy nhiều worker vẫn đúng (khóa dòng, chạy lại vô hại).
- Chưa giới hạn tần suất tra cứu và đặt đơn; đặt ở reverse proxy khi triển khai.
