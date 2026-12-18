# Backend 3B: sửa đơn, khôi phục đơn, sổ người nhận, gắn đơn vãng lai — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách sửa được đơn trước giờ giao 24 giờ; admin khôi phục được đơn tự hủy; khách có sổ người nhận; đơn đặt lúc chưa đăng nhập gắn được vào tài khoản. Chỉ API.

**Architecture:** Sửa đơn dùng lại quy tắc đặt đơn (khung giờ, 24 giờ, giới hạn ngày) với một tham số "bỏ qua đơn này" trong phần đếm chỗ; mọi số tiền vẫn suy ra từ sổ thanh toán, không ghi sổ tự động. Sổ người nhận là package nhỏ `app/recipients` theo mẫu `app/favorites`. Gắn đơn là hàm trong `orders/service.py`, gọi từ router khách và từ đăng nhập Google.

**Tech Stack:** FastAPI, SQLAlchemy 2 (sync), Alembic, PostgreSQL 17, pytest, `uv`.

**Spec:** [2026-12-18-backend-orders-b-design.md](../specs/2026-12-18-backend-orders-b-design.md). Nghiệp vụ gốc: [overview.md](../../../overview.md) mục 2, 4, 8.

## Global Constraints

- Lệnh test chạy trong `backend/` với biến môi trường trỏ tới PostgreSQL tạm (không sửa `backend/.env`): `DATABASE_URL=postgresql+psycopg://flowershop:pw@localhost:5433/flowershop`, `TEST_DATABASE_URL=postgresql+psycopg://flowershop:pw@localhost:5433/flowershop_test`. Cụm tạm ở `C:\Users\admin\AppData\Local\Temp\claude\s\531088322536\scratchpad\pgdata`, bin ở `D:\PostgresSQL\PostgreSQL17\bin`; khởi động bằng `pg_ctl -D <pgdata> -o "-p 5433" -l <log> start` (PowerShell; `-w` treo trong bash) và tắt bằng `pg_ctl ... -m fast stop` khi xong.
- Hạn sửa = hạn hủy: `has_at_least_24h_before(giờ giao, now)`, giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- Lỗi nghiệp vụ là `Conflict` (409) hoặc `NotFound` (404) từ `app.catalog.service`; thông báo bằng tiếng Việt. Đơn không tồn tại hoặc không có quyền: cùng một thông báo `"Không tìm thấy đơn hàng"`.
- Tiền là số nguyên đồng. Tổng đơn tính bằng `app.orders.pricing.order_totals(line_totals, shipping_fee)`.
- Test dùng đồng hồ cố định `clock` (`NOW` = 2099-02-10 10:00; `DAY` = 2099-02-12; đơn mẫu giao 09:00, một bó Size Vừa 650.000đ + phí giao 30.000đ = 680.000đ, cọc 204.000đ). Đổi `clock.now` để tua thời gian.
- Commit trên nhánh `backend-orders-b`; thông điệp commit kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Không push, không merge khi chưa được hỏi.

## Review Focus

1. Hai khách tranh chỗ cuối của một ngày, một người đặt mới, một người sửa sang ngày đó: đúng một người được, người kia nhận 409 và đơn không đổi (Task 4).
2. Sửa đơn có mẫu hoa đã ẩn: giữ nguyên hoặc giảm số lượng được, tăng thì bị từ chối (Task 4).
3. Giờ giao đúng mốc 24 giờ, cả giờ hiện tại và giờ mới: đúng 24 giờ thì được, thiếu một phút thì không (Task 4).
4. `refund_due` của đơn lẻ và của Dashboard khớp nhau khi đơn đã trả dư sau khi giảm giá (Task 1).
5. Gắn đơn: đơn của tài khoản khác, liên hệ sai, đơn đã gắn rồi, tài khoản Google có mật khẩu (Task 7).

---

### Task 1: `refund_due` cho đơn trả dư

**Files:**
- Modify: `backend/app/payments/rules.py`, `backend/app/reports/service.py` (hàm `receivable`)
- Test: `backend/tests/test_payment_rules.py`, `backend/tests/test_report_receivable.py`

**Interfaces:**
- Produces: `summarize(...)` trả `refund_due = net` nếu đơn đã hủy, ngược lại `max(net - total, 0)`. `receivable(db)` trả cùng số cho tổng toàn shop.

- [ ] **Step 1: Viết test hỏng.** Trong `test_payment_rules.py`: `summarize(total=500_000, deposit=150_000, cancelled=False, entries=[("thu", 680_000)])` có `refund_due == 180_000` và `outstanding == 0`; đơn chưa trả dư (`entries=[("thu", 500_000)]`) có `refund_due == 0`; đơn đã hủy vẫn `refund_due == net`. Trong `test_report_receivable.py` (theo mẫu các test sẵn có trong file): một đơn chưa hủy được thu dư rồi giảm tổng, `receivable(db)` và tổng `refund_due` của `summarize` trên cùng đơn bằng nhau.
- [ ] **Step 2: Chạy, thấy hỏng.** `uv run pytest tests/test_payment_rules.py tests/test_report_receivable.py -q`. Expected: các test mới FAIL vì `refund_due == 0`.
- [ ] **Step 3: Sửa `summarize`** theo công thức trên; sửa `receivable` để cột `refund_due` cộng `greatest(paid, 0)` cho đơn đã hủy và `greatest(paid - Order.total, 0)` cho đơn chưa hủy.
- [ ] **Step 4: Chạy, thấy đạt**, cùng `tests/test_dashboard.py tests/test_order_payment_summary.py`. Expected: PASS.
- [ ] **Step 5: Commit** `fix: an overpaid order shows the amount to refund`.

### Task 2: Cột `edited_at`, bảng `recipients`, migration

**Files:**
- Create: `backend/app/recipients/__init__.py`, `backend/app/recipients/models.py`, `backend/alembic/versions/0013_edited_at_recipients.py`
- Modify: `backend/app/orders/models.py`, `backend/app/orders/schemas.py`, `backend/app/orders/service.py` (`order_fields`), `backend/alembic/env.py` (thêm `"app.recipients.models"` vào danh sách module)
- Test: `backend/tests/test_order_place.py`

**Interfaces:**
- Produces: `Order.edited_at: Mapped[datetime | None]` (timestamptz); `OrderOut.edited_at: datetime | None`; `class Recipient(Base)` bảng `recipients` với `id`, `user_id` (FK `users.id` ondelete CASCADE, chỉ mục), `label: String(40)`, `name: String(120)`, `phone: String(10)`, `address: String(300)`, `created_at` (timestamptz, `server_default=func.clock_timestamp()`).

- [ ] **Step 1: Viết test hỏng.** Trong `test_order_place.py`: đơn vừa đặt có `"edited_at"` trong JSON và bằng `None`.
- [ ] **Step 2: Chạy.** `uv run pytest tests/test_order_place.py -q`. Expected: FAIL (thiếu khóa `edited_at`).
- [ ] **Step 3: Thêm cột và model**; `order_fields` trả `edited_at` đã đổi sang giờ Việt Nam khi có giá trị. Sinh migration bằng `uv run alembic revision --autogenerate -m "edited_at recipients" --rev-id 0013`, sửa tên file cho khớp, kiểm tra nội dung chỉ có hai thay đổi trên.
- [ ] **Step 4: Chạy** `uv run pytest -q` (cả bộ, vì migration chạy lại trên DB test) và `uv run alembic check`. Expected: PASS và "No new upgrade operations detected".
- [ ] **Step 5: Commit** `feat: edited_at on orders and the recipients table`.

### Task 3: Đếm chỗ bỏ qua một đơn

**Files:**
- Modify: `backend/app/orders/capacity.py`, `backend/app/orders/service.py` (`_check_capacity`, `_check_schedule`)
- Test: `backend/tests/test_order_capacity.py`

**Interfaces:**
- Produces: `capacity.order_count(db, d, now, exclude_order_id: int | None = None) -> int`; `capacity.ordered_qty(db, d, now, exclude_order_id: int | None = None) -> dict[int, int]`; `_check_capacity(db, d, lines, now, exclude_order_id: int | None = None)`; `_check_schedule(db, delivery: DeliveryIn, now)` (nhận thẳng `DeliveryIn` thay vì `PlaceOrderIn`; chỗ gọi cũ truyền `data.delivery`).

- [ ] **Step 1: Viết test hỏng** (theo cách dựng đơn trong file): ngày giới hạn 1 đơn, đã có 1 đơn; `order_count(db, d, now)` là 1, `order_count(db, d, now, exclude_order_id=<id đơn đó>)` là 0. Tương tự `ordered_qty` bỏ số bó của đơn đó.
- [ ] **Step 2: Chạy.** Expected: FAIL (`TypeError` tham số lạ).
- [ ] **Step 3: Thêm tham số**, lọc `Order.id != exclude_order_id` khi có; chuyển `_check_schedule` sang nhận `DeliveryIn`.
- [ ] **Step 4: Chạy** `uv run pytest tests/test_order_capacity.py tests/test_order_place.py tests/test_concurrency.py -q`. Expected: PASS (đặt đơn không đổi hành vi).
- [ ] **Step 5: Commit** `refactor: count order capacity while skipping one order`.

### Task 4: Khách sửa đơn

**Files:**
- Create: `backend/tests/test_order_edit.py`
- Modify: `backend/app/orders/schemas.py`, `backend/app/orders/service.py`, `backend/app/orders/router.py`

**Interfaces:**
- Consumes: `capacity.*` và `_check_schedule`/`_check_capacity` từ Task 3; `Order.edited_at` từ Task 2; `lock_order`, `_is_final`, `_delivery_at`, `order_out`, `get_by_token` đã có.
- Produces: `EditOrderIn(_Body)` với `items: list[ItemIn]` (1–50), `delivery: DeliveryIn`, `note: text(0, 500) = ""`, `expected_total: int` (0–10**12); `service.edit_order(db, token: str, data: EditOrderIn) -> Order`; `PUT /orders/by-token/{token}` trả `OrderOut`.

Thông báo lỗi (409 trừ khi ghi khác): `"Đơn này không sửa được nữa."` (đơn đã kết thúc); `"Đã quá hạn sửa đơn (trước giờ giao ít nhất 24 giờ)."`; `"Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng."`; `"{tên mẫu} không còn bán."` khi thêm dòng mới hoặc tăng số lượng của mẫu/kích thước không còn bán; các lỗi khung giờ và giới hạn dùng lại của đặt đơn.

- [ ] **Step 1: Viết test hỏng** trong `test_order_edit.py`, hàm trợ giúp `_edit(client, order, product, **over)` gọi `PUT` với thân dựng từ `order_payload` (bỏ `request_id`, `orderer`, `pay_mode`). Các test, mỗi test một hành vi:
  - `test_edit_changes_everything_and_recomputes_totals`: đổi sang một bó Size Lớn (920.000đ), ngày 2099-02-13, địa chỉ mới, ghi chú mới, `expected_total` 950.000 → 200; `totals.total == 950000`, `deposit_amount == 285000`, `delivery.date == "2099-02-13"`, `edited_at` khác `None`, trạng thái và `payment_deadline` giữ nguyên, `orderer` không đổi.
  - `test_edit_keeps_original_price_of_existing_lines`: admin đổi giá mẫu lên 700.000 sau khi đặt; sửa đơn giữ nguyên dòng cũ (`expected_total` 680.000) vẫn được, đơn giá dòng cũ là 650.000; thêm một dòng Size Nhỏ lấy giá hiện tại.
  - `test_edit_wrong_expected_total_is_rejected` và đơn giữ nguyên (đọc lại bằng `GET /orders/by-token/...`).
  - `test_edit_at_exactly_24_hours_ok_and_one_minute_less_refused`: `clock.now = 2099-02-11 09:00` được; `09:01` bị `"Đã quá hạn sửa đơn..."`. Thêm trường hợp giờ giao **mới** sát 24 giờ: ở `clock.now = 2099-02-10 10:00`, đổi sang ngày 2099-02-11 giờ 09:00 bị từ chối bởi quy tắc 24 giờ của đặt đơn, 10:00 được.
  - `test_edit_final_orders_refused`: đơn `da_huy` và `hoan_thanh` → `"Đơn này không sửa được nữa."`; đơn `cho_xac_nhan` quá `payment_deadline` cũng vậy.
  - `test_edit_to_full_day_refused_and_order_unchanged`: ngày đích đã đủ giới hạn đơn (`DayOverride` order_limit) → 409 `"Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác."`; đơn giữ ngày cũ. Đổi giờ trong **cùng ngày đã đầy** (đơn này đang chiếm chỗ) vẫn được.
  - `test_edit_respects_product_limit_without_double_counting`: mẫu giới hạn 2 bó/ngày, đơn này đã 2 bó → sửa thành 2 bó vẫn được, 3 bó bị `"... chỉ còn nhận ... bó trong ngày này."`.
  - `test_edit_hidden_product`: ẩn mẫu sau khi đặt 2 bó: giữ 2 hoặc giảm còn 1 được; tăng lên 3 và thêm mẫu ẩn khác → `"{tên} không còn bán."`.
  - `test_edit_duplicate_items_are_summed_and_empty_items_rejected` (422 khi `items` rỗng).
  - `test_edit_unknown_token` → 404 `"Không tìm thấy đơn hàng"`.
  - `test_edit_outstanding_follows_the_new_total`: sau khi thu cọc 204.000 và sửa lên 950.000, `payment.outstanding == 746000`; với một đơn khác đã thu đủ 680.000 rồi sửa xuống một bó Size Nhỏ (480.000 + 30.000 = 510.000) thì `payment.outstanding == 0` và `payment.refund_due == 170000` (số của Task 1); ghi dòng hoàn 170.000 thì `refund_due == 0`.
  - `test_two_customers_race_for_the_last_slot` theo mẫu `tests/test_concurrency.py`: ngày đích còn đúng một chỗ, một luồng đặt đơn mới, một luồng sửa đơn khác sang ngày đó; đúng một thành công, đơn bị từ chối giữ ngày cũ.
- [ ] **Step 2: Chạy.** `uv run pytest tests/test_order_edit.py -q`. Expected: FAIL (405 hoặc 404 vì chưa có route).
- [ ] **Step 3: Cài `edit_order`** trong `orders/service.py`. Thứ tự: lấy đơn theo token; khóa ngày giao cũ và mới theo thứ tự tăng dần rồi đọc lại đơn (`lock_order` cho ngày cũ, `capacity.lock_day` cho ngày mới nếu khác, ngày nhỏ trước); kiểm tra theo đúng thứ tự: đã kết thúc → còn 24 giờ tới giờ giao hiện tại → `_check_schedule` cho giờ mới → dựng dòng (`_edited_lines`: gộp trùng, dòng đã có giữ tên và đơn giá cũ, dòng mới hoặc phần tăng thêm cần mẫu và kích thước còn bán, giá cũ cho phần tăng của dòng đã có) → tổng ≤ `MAX_ITEMS_TOTAL` → `expected_total` → `_check_capacity(..., exclude_order_id=order.id)`. Khi qua hết: thay `order.lines`, cập nhật giao hàng và ghi chú, tính lại `items_total`/`total`/`deposit_amount` bằng `order_totals` với `order.shipping_fee`, đặt `edited_at = now`, commit. Thêm route `PUT /orders/by-token/{token}` vào `orders/router.py`.
- [ ] **Step 4: Chạy** `uv run pytest tests/test_order_edit.py tests/test_order_customer.py tests/test_order_place.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: customers can edit an order up to 24 hours before delivery`.

### Task 5: Admin khôi phục đơn tự hủy

**Files:**
- Create: `backend/tests/test_order_restore.py`
- Modify: `backend/app/orders/service.py`, `backend/app/orders/admin_router.py`

**Interfaces:**
- Consumes: `capacity`, `_check_capacity(..., exclude_order_id)`, `lock_order`, `record_status`, `summary_of` (`app.payments.summary`), `payment_deadline` (`app.core.shop_time`), `get_effective_day`.
- Produces: `service.restore_order(db, order_id: int, actor_id: int) -> Order`; `POST /admin/orders/{id}/restore` trả `AdminOrderOut`.

Thông báo 409: `"Chỉ khôi phục được đơn do hệ thống tự hủy."`; `"Đã quá giờ giao, không khôi phục được."`; lỗi hết chỗ dùng lại của `_check_capacity`.

- [ ] **Step 1: Viết test hỏng** (đơn tự hủy: đặt đơn rồi `clock.now` quá `payment_deadline` và gọi `expire_unpaid_orders` hoặc `GET` admin để `expire_if_due`):
  - khôi phục đơn chưa thu tiền → `cho_xac_nhan`, `payment_deadline` mới lớn hơn lúc khôi phục, lịch sử có dòng `da_huy → cho_xac_nhan` với `actor == "admin"`;
  - đơn đã thu đủ cọc (ghi `thu` 204.000 sau khi đơn bị hủy) → `da_xac_nhan`;
  - đơn khách hủy, đơn admin hủy, đơn chưa hủy → 409 `"Chỉ khôi phục được đơn do hệ thống tự hủy."`;
  - đã quá giờ giao → 409 `"Đã quá giờ giao, không khôi phục được."`;
  - ngày đã đủ giới hạn đơn, và mẫu đã đủ giới hạn bó → 409 và đơn vẫn `da_huy`;
  - khách thường gọi → 403; chưa đăng nhập → 401; id không có → 404.
- [ ] **Step 2: Chạy.** `uv run pytest tests/test_order_restore.py -q`. Expected: FAIL (404 route).
- [ ] **Step 3: Cài `restore_order`** và route. Khóa ngày qua `lock_order`; "do hệ thống tự hủy" nghĩa là mục lịch sử cuối cùng có `new_status == CANCELLED` và `actor == "he_thong"`. Số đã thu ròng = `paid - refunded` của `summary_of(order)`; `pay_now = total` nếu `pay_mode == "full"` ngược lại `deposit_amount`. Hạn mới: `payment_deadline(now, get_effective_day(db, now.date()).working)`.
- [ ] **Step 4: Chạy** `uv run pytest tests/test_order_restore.py tests/test_order_admin.py tests/test_order_expiry.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: admin can restore an order the system cancelled`.

### Task 6: Sổ người nhận

**Files:**
- Create: `backend/app/recipients/schemas.py`, `backend/app/recipients/router.py`, `backend/tests/test_recipients.py`
- Modify: `backend/app/main.py` (thêm `app.include_router(recipients.router)`)

**Interfaces:**
- Consumes: `Recipient` từ Task 2; `Phone` (`app.orders.schemas`), `text` (`app.catalog.schemas`), `current_user`, `NotFound`, `Conflict`.
- Produces: `RecipientIn(label: text(0, 40) = "", name: text(1, 120), phone: Phone, address: text(1, 300))`; `RecipientOut(id, label, name, phone, address)`; `MAX_RECIPIENTS = 20`; routes `GET/POST /me/recipients`, `PUT/DELETE /me/recipients/{id}`.

- [ ] **Step 1: Viết test hỏng** trong `test_recipients.py` (người dùng từ `make_user` + `login_as`): thêm → 201 và SĐT được chuẩn hóa (`"0912 345 678"` thành `"0912345678"`); danh sách mới nhất trước; sửa thay toàn bộ trường; xóa → 204 rồi 404; thêm mục thứ 21 → 409 `"Sổ người nhận đã đủ 20 mục"`; người dùng khác sửa hoặc xóa mục của người kia → 404 và mục còn nguyên; chưa đăng nhập → 401; thiếu tên hoặc SĐT sai → 422.
- [ ] **Step 2: Chạy.** Expected: FAIL (404 route).
- [ ] **Step 3: Cài router** theo mẫu `app/favorites/router.py` (id trong đường dẫn giới hạn 1–2**31−1); số mục đếm trong cùng transaction với việc thêm.
- [ ] **Step 4: Chạy** `uv run pytest tests/test_recipients.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: customers keep an address book of recipients`.

### Task 7: Gắn đơn vãng lai vào tài khoản

**Files:**
- Create: `backend/tests/test_order_claim.py`
- Modify: `backend/app/orders/service.py`, `backend/app/orders/router.py`, `backend/app/auth/google.py` (`_start_session`), `backend/tests/test_google.py`

**Interfaces:**
- Consumes: `service.lookup`, `lock_order`, `normalize_email`.
- Produces: `service.claim_order(db, user: User, code: str, contact: str) -> Order`; `service.attach_guest_orders(db, user: User) -> int` (số đơn đã gắn; không làm gì nếu `user.password_hash is not None`); `POST /me/orders/claim` (thân `LookupIn`) trả `OrderOut`.

- [ ] **Step 1: Viết test hỏng.**
  - `test_order_claim.py`: đặt đơn khi chưa đăng nhập; đăng nhập rồi `POST /me/orders/claim` với mã đơn và email → 200, `GET /me/orders` có đơn đó; dùng số điện thoại cũng được; liên hệ sai hoặc mã không có → 404 `"Không tìm thấy đơn hàng"`; đơn đã gắn cho chính mình → 200 nguyên vẹn; đơn thuộc tài khoản khác → 404 cùng thông báo và đơn không đổi chủ; chưa đăng nhập → 401.
  - `test_google.py` (dùng fixture `google` sẵn có): khách đặt đơn với email `an@gmail.com` (hoa thường khác nhau) khi chưa đăng nhập; đăng nhập Google lần đầu bằng `An@Gmail.com` → đơn gắn vào tài khoản mới; đơn đặt thêm sau đó rồi đăng nhập Google lần nữa cũng được gắn; email khác không bị gắn; tài khoản **có mật khẩu** (tạo bằng `make_user(email="an@gmail.com")`) đăng nhập Google → đơn không được gắn; đơn đã có chủ khác không bị cướp.
- [ ] **Step 2: Chạy.** `uv run pytest tests/test_order_claim.py tests/test_google.py -q`. Expected: FAIL.
- [ ] **Step 3: Cài hai hàm và route.** `claim_order`: `lookup` rồi `lock_order`; `user_id is None` thì gắn và commit; bằng `user.id` thì trả nguyên; khác thì `NotFound`. `attach_guest_orders`: một lệnh `UPDATE orders SET user_id = :id WHERE user_id IS NULL AND lower(orderer_email) = :email`, commit, trả `rowcount`. Gọi nó trong `_start_session` ngay sau `find_or_create_google_user`.
- [ ] **Step 4: Chạy** các file trên cùng `tests/test_order_customer.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: attach guest orders to an account by claim or Google sign-in`.

### Task 8: Kiểm tra toàn bộ và tài liệu

**Files:**
- Modify: `docs/TIEN-DO.md`

- [ ] **Step 1: Chạy** `uv run pytest -q` (cả bộ) và `uv run alembic check`. Expected: mọi test PASS (331 cũ + test mới); "No new upgrade operations detected".
- [ ] **Step 2: Chạy thử thật.** Khởi động `uvicorn app.main:app --port 8000` trỏ vào cụm tạm, đặt một đơn qua `POST /orders`, sửa nó bằng `PUT`, hủy-hết hạn rồi khôi phục bằng `POST /admin/orders/{id}/restore`, thêm một người nhận. Dừng đúng tiến trình đã khởi động.
- [ ] **Step 3: Cập nhật `docs/TIEN-DO.md`:** bảng "Backend 3B" (các task xong), dòng trong "Các plan sắp tới", nhật ký ngày làm; ghi việc để lại: giao diện nối vào sửa đơn / khôi phục / sổ người nhận / gắn đơn, tự gắn cho đăng ký thường chờ xác thực email, giá tăng khi sửa là khách chuyển thêm rồi shop ghi thu thủ công.
- [ ] **Step 4: Commit** `docs: record backend 3B progress`.
