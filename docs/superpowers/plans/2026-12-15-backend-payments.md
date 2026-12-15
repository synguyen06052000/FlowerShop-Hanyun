# Backend sổ thanh toán Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi đơn có sổ thanh toán chỉ thêm; các số đã thu/đã hoàn/còn phải thu và trạng thái thanh toán tự suy ra; ghi khoản thu bắt buộc thì đơn tự xác nhận.

**Architecture:** Module `app/payments` (model, hàm tính thuần, schemas, service) và router admin riêng; `app/orders` chỉ gọi `payments.rules.summarize` để gắn trường `payment` vào đơn. Mọi con số tính lúc đọc từ sổ, không lưu riêng.

**Tech Stack:** như các plan backend trước (FastAPI, SQLAlchemy 2 sync, Alembic, pytest). Không thêm thư viện.

**Spec:** [2026-12-15-backend-payments-design.md](../specs/2026-12-15-backend-payments-design.md)

## Global Constraints

- Lệnh chạy trong `backend/`. Test cần PostgreSQL theo `.env`; chưa có thì tạo cụm tạm cổng 5433 và truyền `DATABASE_URL`/`TEST_DATABASE_URL` bằng biến môi trường, không sửa `.env`.
- Tiền là số nguyên VND. `kind`: `thu`, `hoan`. `method`: `chuyen_khoan`, `tien_mat`. `payment_status`: `chua_thanh_toan`, `da_dat_coc`, `da_thanh_toan_du`, `hoan_mot_phan`, `hoan_toan_bo`.
- Trạng thái đơn giữ nguyên mã cũ (`cho_xac_nhan`, … `da_huy`); `deposit_amount = (total*3+5)//10` có sẵn trên đơn.
- Lỗi nghiệp vụ → 409; dữ liệu sai dạng → 422; không thấy → 404; `/admin/*` dùng `require_admin`. Thông báo tiếng Việt.
- "Bây giờ" lấy qua `now_vn` (như `app/orders`), không dùng `datetime.now`.
- Model mới thêm vào `alembic/env.py`; sau migration `uv run alembic upgrade head && uv run alembic check` không còn thay đổi.
- Số tiền trong body có trần `le=10**10`; trường `note` ≤ 300 ký tự.
- Cuối mỗi task cập nhật bảng "Backend sổ thanh toán" trong `docs/TIEN-DO.md`; commit kết thúc bằng `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Bấm ghi cọc hai lần cùng lúc (hai request song song, khác `request_id`) → tổng thu không vượt `total`; một request bị 409 (Task 2).
2. Gửi lại cùng `request_id` sau lỗi mạng → không tạo dòng thứ hai, trả kết quả cũ (Task 2).
3. Tiền về sau khi đơn đã tự hủy → ghi được, đơn vẫn `da_huy`, `refund_due` > 0 (Task 2, 3).
4. Hoàn nhiều hơn đã thu, hoặc `amount` = 0 / âm / quá lớn (> int32) → 409/422, không 500 (Task 2).
5. Đơn đã hủy có thu → `outstanding = 0`, `refund_due = net`; hoàn đủ thì `refund_due = 0` và `payment_status = hoan_toan_bo` (Task 1, 3).
6. Khách gọi route sổ của admin, hoặc đọc đơn của khách khác → 401/403/404, không lộ sổ (Task 3).
7. Đơn trả đủ (`full`) mới thu 30% → chưa tự xác nhận; thu nốt tới 100% thì xác nhận (Task 2).

---

### Task 1: Bảng sổ và hàm tính

**Files:**
- Create: `app/payments/__init__.py`, `app/payments/models.py`, `app/payments/rules.py`, `alembic/versions/0011_payments.py`
- Modify: `alembic/env.py` (import `app.payments.models`)
- Test: `tests/test_payment_rules.py`

**Interfaces:**
- Produces:
  - `Payment` (bảng `payments`, trường như spec; `Order.payments` quan hệ `order_by=Payment.id`, `cascade="all, delete-orphan"` khai báo trong `app/orders/models.py`).
  - `THU = "thu"`, `HOAN = "hoan"`.
  - `@dataclass(frozen=True) class PaymentSummary: total: int; paid: int; refunded: int; outstanding: int; refund_due: int; status: str`.
  - `summarize(*, total: int, deposit: int, cancelled: bool, entries: Iterable[tuple[str, int]]) -> PaymentSummary` (entries là `(kind, amount)`).

- [x] **Step 1: Viết test `test_payment_rules.py`** (hàm thuần, không DB), mỗi dòng một trường hợp `summarize(total=680000, deposit=204000, …)`:
  - không có dòng → `paid=0, outstanding=680000, status="chua_thanh_toan"`;
  - thu 100000 → `status="chua_thanh_toan"`, `outstanding=580000` (dưới 30%);
  - thu 204000 → `da_dat_coc`; thu 204000+476000 → `da_thanh_toan_du, outstanding=0`;
  - thu 680000, hoàn 100000 → `hoan_mot_phan`, `outstanding=100000`;
  - thu 680000, hoàn 680000 → `hoan_toan_bo`, `outstanding=680000` (đơn còn sống);
  - `cancelled=True`, thu 204000 → `outstanding=0, refund_due=204000`; cộng hoàn 204000 → `refund_due=0, status="hoan_toan_bo"`;
  - `cancelled=False` thu 204000 → `refund_due=0`.
  - (Đính chính khi làm: thu 680000 rồi hoàn 680000 trên đơn còn sống → `outstanding=680000`, vì khách lại nợ đủ; chỉ đơn hủy mới `outstanding=0`.)
- [x] **Step 2: Chạy, thấy FAIL** — `uv run pytest tests/test_payment_rules.py -q`. Expected: lỗi import `app.payments`.
- [x] **Step 3: Cài đặt** `rules.summarize` theo thứ tự xét trong spec; `models.Payment` (cột `request_id` UUID duy nhất, chỉ mục theo `order_id`); migration `0011_payments`; import trong `alembic/env.py`.
- [x] **Step 4: Chạy lại, PASS**; `uv run alembic upgrade head && uv run alembic check` → "No new upgrade operations detected"; toàn bộ `uv run pytest -q` xanh (246 test cũ không hỏng).
- [x] **Step 5:** Thêm bảng "Backend sổ thanh toán" vào TIEN-DO (task 1 Xong), commit `feat: payment ledger model and rules`.

### Task 2: Ghi thu/hoàn, tự xác nhận

**Files:**
- Create: `app/payments/schemas.py`, `app/payments/service.py`, `app/payments/router.py`
- Modify: `app/main.py` (đăng ký router), `app/orders/service.py` nếu cần xuất `lock_order`, `_record_status`, `_expire_if_due` dưới tên công khai
- Test: `tests/test_payment_record.py`; test song song thêm vào `tests/test_concurrency.py`

**Interfaces:**
- Consumes: `summarize` (Task 1); `lock_order(db, order)`, `_record_status(order, status, now, actor, actor_id)`, `_expire_if_due(db, order, now) -> bool` trong `app/orders/service.py` (đổi tên bỏ dấu gạch dưới đầu nếu dùng từ module khác).
- Produces:
  - Schemas: `PaymentIn(request_id: UUID, kind: Literal["thu","hoan"], amount: int (1..10**10), method: Literal["chuyen_khoan","tien_mat"], note: str = "" (≤300))`, `PaymentEntryOut(id, kind, amount, method, recorded_at, actor_id, note)`, `PaymentSummaryOut(total, paid, refunded, outstanding, refund_due, status)`, `LedgerOut(summary: PaymentSummaryOut, entries: list[PaymentEntryOut])`.
  - `service.record_payment(db, order_id: int, data: PaymentIn, actor_id: int) -> tuple[LedgerOut, bool]` (bool = đã tạo mới); `service.ledger(db, order_id) -> LedgerOut`.
  - Route `POST /admin/orders/{order_id}/payments` → 201 / 200 (lặp `request_id`), `GET /admin/orders/{order_id}/payments` → 200.

- [x] **Step 1: Viết test `test_payment_record.py`** (dùng fixture `shop` kiểu `test_order_admin.py`: admin đã đăng nhập, `clock`, đơn cọc `total=680000`, `deposit=204000`), mỗi test một hành vi:
  - `test_deposit_confirms_the_order`: thu 204000 `chuyen_khoan` → 201, `summary.status == "da_dat_coc"`, đơn sang `da_xac_nhan`, lịch sử có dòng `actor="admin"`.
  - `test_below_deposit_does_not_confirm`: thu 100000 → đơn vẫn `cho_xac_nhan`; thu thêm 104000 → `da_xac_nhan`.
  - `test_full_mode_needs_full_amount`: đơn `pay_mode="full"`, thu 204000 → chưa xác nhận; thu 476000 → xác nhận, `da_thanh_toan_du`.
  - `test_collect_remaining_on_delivery`: sau cọc thu tiếp 476000 `tien_mat` → `outstanding == 0`, `da_thanh_toan_du`.
  - `test_collect_over_outstanding_is_rejected`: thu 680001 → 409 "Số tiền thu vượt phần còn phải thu (680000đ)." và sổ không có dòng nào.
  - `test_refund_over_collected_is_rejected`: đã thu 204000, hoàn 204001 → 409 "Số tiền hoàn vượt số tiền đã thu (204000đ)."
  - `test_amount_bounds`: `amount` 0, -5, `10**10 + 1`, `3_000_000_000` (quá int32 nhưng trong trần) → 422 hoặc 409, không bao giờ 500.
  - `test_same_request_id_returns_the_first_result`: gửi hai lần cùng `request_id` → lần 2 là 200, `entries` chỉ 1 dòng.
  - `test_late_money_after_expiry`: dời đồng hồ qua `payment_deadline`, thu 204000 → 201, đơn `da_huy`, `summary.refund_due == 204000`, `outstanding == 0`.
  - `test_cancelled_refund_flow`: đã thu 204000, admin hủy đơn, `refund_due == 204000`; hoàn 204000 → `refund_due == 0`, `status == "hoan_toan_bo"`.
  - `test_customer_cannot_use_ledger_routes`: khách thường và chưa đăng nhập → 403/401 cho cả GET và POST; đơn không tồn tại → 404.
- [x] **Step 2: Test song song** trong `test_concurrency.py`, theo mẫu test khóa ngày hiện có: hai luồng cùng `POST` thu 400000 (khác `request_id`) lên đơn `total=680000`, chờ nhau bằng `threading.Barrier`; Expected: đúng một 201 và một 409, tổng thu 400000.
- [x] **Step 3: Chạy, thấy FAIL** — `uv run pytest tests/test_payment_record.py tests/test_concurrency.py -q`. Expected: 404 do chưa có route.
- [x] **Step 4: Cài đặt** `record_payment`: tìm theo `request_id` trước (trùng → trả kết quả cũ, `created=False`); lấy đơn, `lock_order`; `_expire_if_due` (đơn hết hạn thành `da_huy`, vẫn cho ghi); kiểm hạn mức `thu`/`hoan` theo spec; thêm `Payment` với `recorded_at = now_vn()`; nếu `thu` và đơn `cho_xac_nhan` và `net >= pay_now` thì `_record_status(order, "da_xac_nhan", now, "admin", actor_id)`; `commit`. Bắt `IntegrityError` trên `request_id` (hai request cùng id đến cùng lúc) → rollback và trả dòng đã có. Router mỏng, `require_admin` ở mức router.
- [x] **Step 5: Chạy lại, PASS**, rồi `uv run pytest -q` toàn bộ xanh. Mutation: bỏ `lock_order` → test song song phải FAIL (ghi vào ledger), khôi phục.
- [x] **Step 6:** TIEN-DO, commit `feat: record payments and auto-confirm orders`.

### Task 3: Tóm tắt thanh toán trong đơn

**Files:**
- Modify: `app/orders/schemas.py` (thêm `payment: PaymentSummaryOut` vào `OrderOut`), `app/orders/service.py` (`order_fields` điền `payment`; `list_orders`/`user_orders`/`get` nạp sẵn `selectinload(Order.payments)` để không N+1)
- Test: `tests/test_order_payment_summary.py`

**Interfaces:**
- Consumes: `summarize`, `PaymentSummaryOut` (Task 1, 2).
- Produces: mọi đơn trả về (khách tra cứu, `by-token`, `/me/orders`, đơn admin danh sách và chi tiết) có `payment: {total, paid, refunded, outstanding, refund_due, status}`.

- [ ] **Step 1: Viết test** (`test_order_payment_summary.py`):
  - đơn mới đặt: `payment == {total: 680000, paid: 0, refunded: 0, outstanding: 680000, refund_due: 0, status: "chua_thanh_toan"}` ở `by-token`, `lookup`, `/me/orders` và admin chi tiết;
  - sau khi admin thu cọc: khách đọc lại `by-token` thấy `paid=204000`, `status="da_dat_coc"`, nhưng **không** có khóa `entries`/`ledger` trong JSON;
  - đơn đã hủy có thu: `outstanding=0`, `refund_due=204000` ở cả đơn khách và đơn admin;
  - danh sách admin 25 đơn: số câu SQL không tăng theo số đơn (dùng sự kiện `before_cursor_execute` đếm, so sánh 5 đơn với 25 đơn, chênh lệch tối đa 0).
- [ ] **Step 2: Chạy, thấy FAIL** (thiếu `payment`).
- [ ] **Step 3: Cài đặt** theo Interfaces; `cancelled` lấy từ `order.status == "da_huy"`.
- [ ] **Step 4: Chạy lại, PASS**; `uv run pytest -q` toàn bộ xanh (kể cả test đơn cũ: nếu có test so sánh nguyên JSON đơn thì cập nhật thêm khóa `payment`, ghi vào ledger tiến độ).
- [ ] **Step 5:** TIEN-DO, commit `feat: payment summary on orders`.

### Task 4: Chạy thử thật và tài liệu

**Files:** Modify: `docs/TIEN-DO.md`, `README` backend (nếu có mục API), `scratchpad/smoke.py` (không commit).

- [ ] **Step 1:** Cụm Postgres tạm + `uv run uvicorn app.main:app`; bằng script Python gọi API thật: đăng nhập admin (tạo bằng `app.cli.create_admin`), khách đặt đơn cọc → admin `POST` thu 204000 → đơn `da_xac_nhan` → `POST` cùng `request_id` lần nữa trả 200 và vẫn một dòng → thu 476000 `tien_mat` → `da_thanh_toan_du` → hủy đơn (`/admin/orders/{id}/status`) → `refund_due = 680000` → hoàn 680000 → `hoan_toan_bo`. Expected: mọi bước đúng như liệt kê, không 500.
- [ ] **Step 2:** Đặt đơn thứ hai, đợi/dời hạn để scheduler tự hủy (hoặc đặt `payment_deadline` quá khứ bằng SQL trên DB tạm), thu 204000 → 201, đơn vẫn `da_huy`, `refund_due = 204000`.
- [ ] **Step 3:** `uv run pytest -q`, `uv run alembic upgrade head && uv run alembic check`. Expected: toàn bộ xanh, "No new upgrade operations detected".
- [ ] **Step 4:** Cập nhật TIEN-DO (Backend 4 xong; ghi các việc để lại: UI admin cho sổ, UI khách hiển thị số đã thu, cờ "ghi nhầm", báo cáo dùng sổ), dừng mọi tiến trình đã bật, commit `docs: backend payments`.
