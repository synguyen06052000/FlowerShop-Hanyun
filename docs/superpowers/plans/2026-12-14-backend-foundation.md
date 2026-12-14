# Backend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng nền backend FastAPI gồm database PostgreSQL có migration, quy tắc thời gian theo giờ Việt Nam, cấu hình shop theo ngày, và tài khoản (khách, admin, khôi phục mật khẩu, Google), để các plan nghiệp vụ (sản phẩm, đơn hàng, thanh toán…) xây lên trên.

**Architecture:** Ứng dụng FastAPI trong `backend/`, chia module theo nghiệp vụ (`app/auth`, `app/shop`), phần dùng chung đặt trong `app/core`. SQLAlchemy 2 (sync) với psycopg 3, quản lý schema bằng Alembic. Phiên đăng nhập lưu ở server; trình duyệt chỉ giữ token ngẫu nhiên trong cookie httpOnly, còn DB chỉ lưu hash SHA-256 của token. Test chạy trên database `flowershop_test` thật; mỗi test nằm trong một transaction và được rollback khi xong.

**Tech Stack:** Python 3.12 (uv), FastAPI, SQLAlchemy 2, Alembic, psycopg[binary] 3, pydantic-settings, pwdlib[argon2], Authlib + httpx, itsdangerous (SessionMiddleware cho OAuth state), pytest.

**Spec:** [docs/superpowers/specs/2026-12-14-backend-design.md](../specs/2026-12-14-backend-design.md); requirement nghiệp vụ: [overview.md](../../../overview.md).

## Global Constraints

- Python **3.12** qua `uv` (`uv python pin 3.12`); không dùng Python 3.10 của hệ thống.
- PostgreSQL 17 cài sẵn, `psql` ở `D:\PostgresSQL\PostgreSQL17\bin\psql.exe`, service `postgresql-x64-17` (đang dừng, người dùng cần bật bằng quyền Administrator: `Start-Service postgresql-x64-17`). Không dùng Docker.
- Database: `flowershop` (chạy) và `flowershop_test` (test).
- Múi giờ nghiệp vụ `Asia/Ho_Chi_Minh`; DB lưu `timestamptz`.
- Quy tắc 24 giờ tính bao gồm biên (đúng 24 giờ vẫn hợp lệ). Hạn thanh toán là 2 giờ làm việc, không tính thời gian ngoài giờ làm việc.
- Cookie phiên `fs_session`: `HttpOnly`, `SameSite=Lax`, hạn 30 ngày, `Secure` theo cấu hình `SESSION_COOKIE_SECURE`.
- Mật khẩu: Argon2 (`pwdlib`), tối thiểu 8 ký tự. Email: bỏ khoảng trắng hai đầu và chuyển thành chữ thường trước khi lưu hoặc so sánh.
- Link đặt lại mật khẩu: hạn 1 giờ, dùng một lần; đặt lại thành công thì xóa mọi phiên cũ; yêu cầu đặt lại luôn trả `202`.
- `return_to` của đăng nhập Google chỉ chấp nhận đường dẫn bắt đầu bằng `/` nhưng không bắt đầu bằng `//`; nếu không hợp lệ thì dùng `/`.
- CORS chỉ cho phép `FRONTEND_URL` (mặc định `http://localhost:5173`), `allow_credentials=True`.
- Đường dẫn Google login khớp với frontend: `GET /auth/google/login?return_to=...`.
- Thông báo lỗi trả cho người dùng viết bằng tiếng Việt.
- Ngoài phạm vi plan này: sản phẩm, đơn hàng, APScheduler, sổ thanh toán, Zalo, báo cáo, gắn đơn Guest, gộp yêu thích, sổ người nhận (thuộc các plan 2–6 trong spec).

## Review Focus

1. Email nhập khác kiểu chữ hoặc dư khoảng trắng (`" An@Mail.com "` so với `an@mail.com`): phải là cùng một tài khoản, cả khi đăng ký trùng lẫn khi đăng nhập (Task 4).
2. `return_to=https://evil.com` hoặc `//evil.com`: phải chuyển về `/` của frontend, không chuyển ra trang lạ (Task 8).
3. Yêu cầu đặt lại mật khẩu với email không tồn tại: phản hồi giống hệt email có tồn tại, để không lộ ai có tài khoản. Token đã dùng hoặc đã hết hạn: trả 400 (Task 7).
4. Cookie cũ sau khi đăng xuất hoặc sau khi đặt lại mật khẩu: gọi `/auth/me` phải trả 401 (Task 4, Task 7).
5. Admin cấu hình giờ đóng sớm hơn giờ mở, hoặc giới hạn âm: trả 422, không lưu (Task 6).

---

## File Structure

```
backend/
  pyproject.toml, uv.lock, .python-version, .env.example, alembic.ini
  alembic/env.py, alembic/versions/*.py
  app/
    main.py              # create_app(): CORS, SessionMiddleware, routers, /health
    cli.py               # python -m app.cli create-admin
    core/config.py       # Settings (pydantic-settings), get_settings()
    core/db.py           # engine, SessionLocal, Base, get_db
    core/shop_time.py    # SHOP_TZ, DailyHours, quy tắc thời gian
    core/email.py        # EmailSender protocol, SmtpEmailSender, get_email_sender
    auth/models.py       # User, UserSession, PasswordResetToken
    auth/schemas.py
    auth/security.py     # băm mật khẩu, token, chuẩn hóa email/phone
    auth/service.py      # tạo/thu hồi phiên, đăng ký, đăng nhập, đặt lại mật khẩu
    auth/deps.py         # current_user, require_admin
    auth/router.py       # /auth/*
    auth/google.py       # /auth/google/*
    shop/models.py       # ShopSettings, DayOverride
    shop/schemas.py
    shop/service.py      # get_effective_day
    shop/router.py       # /shop/*, /admin/shop/*
  tests/
    conftest.py          # db, client, make_user, login_as
    test_health.py, test_shop_time.py, test_auth.py, test_admin.py,
    test_shop_settings.py, test_password_reset.py, test_google.py
```

---

### Task 1: Khởi tạo dự án, cấu hình, `/health`, CORS

**Files:**
- Create: `backend/pyproject.toml` (do `uv init` sinh), `backend/.python-version`, `backend/.env.example`, `backend/app/__init__.py`, `backend/app/main.py`, `backend/app/core/__init__.py`, `backend/app/core/config.py`, `backend/tests/test_health.py`
- Modify: `.gitignore` ở gốc (tạo nếu chưa có; thêm `.venv/`, `__pycache__/`, `.env`)

**Interfaces:**
- Produces:
  - `class Settings(BaseSettings)` với các field: `database_url: str`, `test_database_url: str`, `frontend_url: str = "http://localhost:5173"`, `session_cookie_secure: bool = False`, `session_secret: str`, `smtp_host: str = "localhost"`, `smtp_port: int = 1025`, `smtp_user: str = ""`, `smtp_password: str = ""`, `smtp_from: str = "no-reply@flowershop.local"`, `google_client_id: str = ""`, `google_client_secret: str = ""`, `api_base_url: str = "http://localhost:8000"`. Đọc từ `backend/.env`.
  - `def get_settings() -> Settings` (có `lru_cache`).
  - `def create_app() -> FastAPI`; `app = create_app()` trong `app/main.py`.

- [x] **Step 1: Khởi tạo**

Nếu gốc dự án chưa là git repo thì chạy `git init`. Sau đó:
```bash
cd backend
uv init --app --name flowershop-backend --no-readme
uv python pin 3.12
uv add fastapi "uvicorn[standard]" sqlalchemy "psycopg[binary]" alembic pydantic-settings "pwdlib[argon2]" authlib httpx itsdangerous email-validator
uv add --dev pytest
```
Xóa `main.py` mẫu do `uv init` tạo. `.env.example` liệt kê đủ biến của `Settings`; `DATABASE_URL=postgresql+psycopg://flowershop:<mật khẩu>@localhost:5432/flowershop`, `TEST_DATABASE_URL` tương tự với `flowershop_test`. Chép ngay thành `.env` (test của Task 1 cần `Settings` đọc được); `SESSION_SECRET` sinh bằng `uv run python -c "import secrets; print(secrets.token_urlsafe(32))"`. Mật khẩu DB điền ở Task 2.

- [x] **Step 2: Viết test thất bại**

```python
# tests/test_health.py
from fastapi.testclient import TestClient
from app.main import create_app

def test_health():
    assert TestClient(create_app()).get("/health").json() == {"status": "ok"}

def test_cors_allows_frontend_with_credentials():
    r = TestClient(create_app()).options("/health", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert r.headers["access-control-allow-credentials"] == "true"

def test_cors_rejects_other_origin():
    r = TestClient(create_app()).options("/health", headers={
        "Origin": "https://evil.com", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in r.headers
```

- [x] **Step 3: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_health.py -v`
Expected: FAIL, `ModuleNotFoundError: app.main`.

- [x] **Step 4: Cài đặt `config.py` và `main.py`**

`create_app` thêm `CORSMiddleware(allow_origins=[settings.frontend_url], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])` và `SessionMiddleware(secret_key=settings.session_secret)` (Authlib cần middleware này để lưu OAuth state).

- [x] **Step 5: Chạy test**

Run: `uv run pytest -v`
Expected: 3 passed.

- [x] **Step 6: Commit**

```bash
git add .gitignore backend
git commit -m "chore: scaffold FastAPI backend with settings, health and CORS"
```

---

### Task 2: Database, Alembic, fixture test

**Files:**
- Create: `backend/app/core/db.py`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/versions/` (rỗng), `backend/tests/conftest.py`, `backend/tests/test_db.py`

**Interfaces:**
- Produces:
  - `class Base(DeclarativeBase)`; `engine`; `SessionLocal = sessionmaker(...)`; `def get_db() -> Iterator[Session]` (FastAPI dependency).
  - Fixture trong `tests/conftest.py`:
    - `db_engine` (scope session): engine trỏ tới `test_database_url`; chạy `alembic upgrade head` một lần.
    - `db` (mỗi test): mở connection, `begin()` transaction ngoài, tạo `Session(bind=conn, join_transaction_mode="create_savepoint")`, cuối test rollback.
    - `client` (mỗi test): `TestClient(create_app())` với `get_db` được override trả về `db`.

- [ ] **Step 1: Tạo database và tài khoản**

Người dùng bật service trước (Global Constraints). Sau đó chạy với quyền tài khoản `postgres`:
```powershell
& "D:\PostgresSQL\PostgreSQL17\bin\psql.exe" -U postgres -c "CREATE ROLE flowershop LOGIN PASSWORD '<mật khẩu>';"
& "D:\PostgresSQL\PostgreSQL17\bin\psql.exe" -U postgres -c "CREATE DATABASE flowershop OWNER flowershop;"
& "D:\PostgresSQL\PostgreSQL17\bin\psql.exe" -U postgres -c "CREATE DATABASE flowershop_test OWNER flowershop;"
```
Chép `.env.example` thành `.env` và điền mật khẩu. Mật khẩu `postgres` do người dùng nhập; executor không đoán.

- [x] **Step 2: Viết test thất bại**

```python
# tests/test_db.py
from sqlalchemy import text
def test_db_connects_to_test_database(db):
    assert db.execute(text("select current_database()")).scalar() == "flowershop_test"
```

- [x] **Step 3: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_db.py -v`
Expected: ERROR, fixture `db` not found.

- [x] **Step 4: Cài đặt**

Chạy `uv run alembic init alembic`. Trong `env.py`: lấy URL từ `get_settings().database_url`, nhưng cho phép ghi đè bằng `config.attributes["url"]` (fixture test dùng cách này để trỏ tới `test_database_url`); `target_metadata = Base.metadata`; import `app.auth.models` và `app.shop.models` trong `try/except ImportError` để các task sau đăng ký model mà không phải sửa `env.py`.

- [x] **Step 5: Chạy test**

Run: `uv run pytest -v`
Expected: tất cả pass.

- [x] **Step 6: Commit**

```bash
git add backend
git commit -m "feat: SQLAlchemy + Alembic setup with transactional test fixtures"
```

---

### Task 3: Quy tắc thời gian theo giờ Việt Nam

**Files:**
- Create: `backend/app/core/shop_time.py`, `backend/tests/test_shop_time.py`

**Interfaces:**
- Produces:
  - `SHOP_TZ = ZoneInfo("Asia/Ho_Chi_Minh")`; `def now_vn() -> datetime` (aware datetime theo `SHOP_TZ`).
  - `@dataclass(frozen=True) class DailyHours: open: time; close: time`
  - `def has_at_least_24h_before(delivery_at: datetime, now: datetime) -> bool`
  - `def is_within_hours(at: datetime, hours: DailyHours) -> bool`: đổi `at` sang `SHOP_TZ` rồi so sánh, bao gồm cả `open` và `close`.
  - `def payment_deadline(placed_at: datetime, working: DailyHours, hours: int = 2) -> datetime`
- Hành vi giống hệt `frontend/src/shared/time/orderRules.ts` (cùng bộ ví dụ test).

- [x] **Step 1: Viết test thất bại**

```python
# tests/test_shop_time.py
from datetime import datetime, time
import pytest
from app.core.shop_time import SHOP_TZ, DailyHours, has_at_least_24h_before, is_within_hours, payment_deadline

H = DailyHours(time(7), time(21))
def vn(s): return datetime.fromisoformat(s).replace(tzinfo=SHOP_TZ)

def test_24h_inclusive():
    assert has_at_least_24h_before(vn("2026-02-11 10:00"), vn("2026-02-10 10:00"))
    assert not has_at_least_24h_before(vn("2026-02-11 09:59"), vn("2026-02-10 10:00"))

def test_window_uses_vietnam_time_for_utc_input():
    from datetime import timezone
    # 2026-02-10 00:30 UTC = 07:30 giờ Việt Nam
    assert is_within_hours(datetime(2026, 2, 10, 0, 30, tzinfo=timezone.utc), H)

@pytest.mark.parametrize("at,ok", [("07:00", True), ("21:00", True), ("21:01", False), ("06:59", False)])
def test_window_inclusive(at, ok):
    assert is_within_hours(vn(f"2026-02-10 {at}"), H) is ok

@pytest.mark.parametrize("placed,expected", [
    ("2026-02-09 23:00", "2026-02-10 09:00"),
    ("2026-02-10 10:00", "2026-02-10 12:00"),
    ("2026-02-10 20:30", "2026-02-11 08:30"),
    ("2026-02-10 05:00", "2026-02-10 09:00"),
    ("2026-02-10 21:00", "2026-02-11 09:00"),
    ("2026-02-10 19:00", "2026-02-10 21:00"),
])
def test_payment_deadline(placed, expected):
    assert payment_deadline(vn(placed), H) == vn(expected)
```

- [x] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_shop_time.py -v`
Expected: FAIL, `ModuleNotFoundError`.

- [x] **Step 3: Cài đặt `shop_time.py`**

Thuật toán của `payment_deadline` giống Task 4 trong plan frontend: con trỏ kéo lên giờ mở cửa nếu đang trước giờ mở; nhảy sang giờ mở cửa ngày hôm sau nếu đang từ giờ đóng cửa trở đi; ngược lại tiêu `min(phần còn lại, đóng cửa − con trỏ)`. Lặp đến khi phần còn lại bằng 0. Mọi phép tính làm trên giờ `SHOP_TZ`.

Ghi chú: Windows không có dữ liệu múi giờ IANA sẵn. Nếu `ZoneInfo("Asia/Ho_Chi_Minh")` báo lỗi thì chạy `uv add tzdata`.

- [x] **Step 4: Chạy test**

Run: `uv run pytest tests/test_shop_time.py -v`
Expected: tất cả pass.

- [x] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: Vietnam-time rules for lead time, delivery window, payment deadline"
```

---

### Task 4: Tài khoản khách: đăng ký, đăng nhập, đăng xuất, hồ sơ

**Files:**
- Create: `backend/app/auth/{__init__,models,schemas,security,service,deps,router}.py`, migration `alembic/versions/0001_auth.py` (tự sinh bằng `uv run alembic revision --autogenerate -m "auth"`, sau đó đọc lại để kiểm tra), `backend/tests/test_auth.py`
- Modify: `backend/app/main.py` (include `auth.router`), `backend/tests/conftest.py` (thêm fixture `make_user`, `login_as`)

**Interfaces:**
- Produces (models):
  - `User`: `id: int`, `email: str` (unique, đã chuẩn hóa), `password_hash: str | None` (None với tài khoản chỉ dùng Google), `full_name: str`, `phone: str | None`, `is_admin: bool = False`, `created_at: timestamptz`.
  - `UserSession`: `id`, `user_id` (FK, cascade), `token_hash: str` (unique, hex SHA-256), `expires_at: timestamptz`, `created_at`.
- Produces (security/service):
  - `def normalize_email(email: str) -> str`
  - `def normalize_phone(phone: str) -> str`: chấp nhận `0xxxxxxxxx` hoặc `+84xxxxxxxxx` (9 chữ số sau), chuẩn hóa về `0xxxxxxxxx`; sai định dạng thì `ValueError`.
  - `def hash_password(p: str) -> str`, `def verify_password(p: str, h: str) -> bool`
  - `def create_session(db: Session, user: User) -> str` (trả token thô), `def revoke_all_sessions(db: Session, user_id: int) -> None`
  - `def set_session_cookie(response: Response, token: str) -> None`, `def clear_session_cookie(response: Response) -> None`
  - `deps.current_user(request, db) -> User` (401 `"Chưa đăng nhập"` nếu thiếu cookie, phiên sai hoặc phiên hết hạn); `deps.optional_user(...) -> User | None`.
- Produces (fixture): `make_user(email="an@mail.com", password="matkhau123", is_admin=False, **kw) -> User`; `login_as(client, user, password="matkhau123") -> None`.
- Endpoints:
  - `POST /auth/register` `{email, password, full_name, phone}` → 201 `UserOut`, kèm cookie. Email trùng → 409 `"Email đã được đăng ký"`.
  - `POST /auth/login` `{email, password}` → 200 `UserOut`, kèm cookie. Sai thông tin → 401 `"Email hoặc mật khẩu không đúng"`.
  - `POST /auth/logout` → 204, xóa phiên trong DB và xóa cookie.
  - `GET /auth/me` → `UserOut` = `{id, email, full_name, phone, is_admin}`.
  - `PATCH /auth/me` `{full_name?, phone?}` → `UserOut`.
  - `POST /auth/me/password` `{current_password, new_password}` → 204. Mật khẩu hiện tại sai → 400. Đổi thành công thì thu hồi mọi phiên khác, giữ phiên hiện tại.

- [x] **Step 1: Viết test thất bại**

```python
# tests/test_auth.py
REG = {"email": " An@Mail.com ", "password": "matkhau123", "full_name": "An", "phone": "+84901234567"}

def test_register_normalizes_and_logs_in(client):
    r = client.post("/auth/register", json=REG)
    assert r.status_code == 201
    assert r.json()["email"] == "an@mail.com" and r.json()["phone"] == "0901234567"
    assert client.get("/auth/me").json()["email"] == "an@mail.com"
    assert "httponly" in r.headers["set-cookie"].lower()

def test_duplicate_email_case_insensitive(client):
    client.post("/auth/register", json=REG)
    assert client.post("/auth/register", json={**REG, "email": "an@mail.com"}).status_code == 409

def test_password_min_8(client):
    assert client.post("/auth/register", json={**REG, "password": "1234567"}).status_code == 422

def test_bad_phone_rejected(client):
    assert client.post("/auth/register", json={**REG, "phone": "12345"}).status_code == 422

def test_login_wrong_password(client, make_user):
    make_user()
    r = client.post("/auth/login", json={"email": "an@mail.com", "password": "sai"})
    assert r.status_code == 401 and r.json()["detail"] == "Email hoặc mật khẩu không đúng"

def test_logout_invalidates_old_cookie(client, make_user):
    make_user(); client.post("/auth/login", json={"email": "AN@mail.com", "password": "matkhau123"})
    token = client.cookies.get("fs_session")
    client.post("/auth/logout")
    client.cookies.set("fs_session", token)
    assert client.get("/auth/me").status_code == 401

def test_expired_session_rejected(client, make_user, db):
    # tạo phiên, sửa expires_at về quá khứ trong db, gọi /auth/me → 401
    ...

def test_update_profile(client, make_user, login_as):
    u = make_user(); login_as(client, u)
    assert client.patch("/auth/me", json={"full_name": "An Nguyễn"}).json()["full_name"] == "An Nguyễn"

def test_change_password_revokes_other_sessions(client, make_user, login_as):
    # đăng nhập ở hai client (client và một TestClient thứ hai dùng chung override db),
    # đổi mật khẩu từ client 1 → client 1 /auth/me 200, client 2 /auth/me 401
    ...
```
Viết đầy đủ phần thân hai test có `...` theo chú thích.

- [x] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_auth.py -v`
Expected: FAIL (404 hoặc lỗi import).

- [x] **Step 3: Cài đặt models, migration, security, service, deps, router; thêm fixture**

Token phiên: `secrets.token_urlsafe(32)`; DB chỉ lưu `hashlib.sha256(token).hexdigest()`. Validator Pydantic gọi `normalize_email`/`normalize_phone`; lỗi chuẩn hóa thành 422.

- [x] **Step 4: Chạy test**

Run: `uv run alembic upgrade head && uv run pytest -v`
Expected: tất cả pass; migration chạy được trên database `flowershop`.

- [x] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: customer accounts with server-side cookie sessions"
```

---

### Task 5: Admin: phân quyền và lệnh tạo admin

**Files:**
- Create: `backend/app/cli.py`, `backend/tests/test_admin.py`
- Modify: `backend/app/auth/deps.py`

**Interfaces:**
- Consumes: `User.is_admin`, `current_user`, `hash_password`, `normalize_email` (Task 4).
- Produces:
  - `deps.require_admin(user = Depends(current_user)) -> User`: trả 403 `"Không có quyền quản trị"` nếu không phải admin.
  - `def create_admin(db: Session, email: str, password: str, full_name: str) -> User`: nếu email đã tồn tại thì bật `is_admin` và đặt lại mật khẩu cho tài khoản đó.
  - CLI: `uv run python -m app.cli create-admin --email ... --full-name ...`, nhập mật khẩu bằng `getpass`.

- [x] **Step 1: Viết test thất bại**

```python
# tests/test_admin.py — dùng một route thử chỉ tồn tại trong test
def test_require_admin(client, make_user, login_as):
    # gắn route GET /_test/admin-only (Depends(require_admin)) vào app của client
    assert client.get("/_test/admin-only").status_code == 401
    login_as(client, make_user()); assert client.get("/_test/admin-only").status_code == 403
    # đăng xuất, đăng nhập bằng admin → 200

def test_create_admin_promotes_existing(db, make_user):
    make_user(email="chu@shop.vn")
    assert create_admin(db, " Chu@Shop.vn ", "matkhaumoi1", "Chủ shop").is_admin
```

- [x] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_admin.py -v`
Expected: FAIL.

- [x] **Step 3: Cài đặt `require_admin`, `create_admin`, `cli.py`**

- [x] **Step 4: Chạy test**

Run: `uv run pytest -v`
Expected: tất cả pass.

- [x] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: admin role guard and create-admin CLI"
```

---

### Task 6: Cấu hình shop: khung giờ giao, giờ làm việc, giới hạn đơn theo ngày

**Files:**
- Create: `backend/app/shop/{__init__,models,schemas,service,router}.py`, migration `alembic/versions/0002_shop.py` (seed dòng mặc định), `backend/tests/test_shop_settings.py`
- Modify: `backend/app/main.py`

**Interfaces:**
- Consumes: `DailyHours` (Task 3), `require_admin` (Task 5).
- Produces:
  - `ShopSettings` (một dòng duy nhất, `id = 1`): `delivery_open`, `delivery_close`, `working_open`, `working_close` (kiểu `time`), `default_order_limit: int`. Migration seed giá trị mặc định: giao 07:00–21:00, làm việc 07:00–21:00, giới hạn 20. Các giá trị này là chỗ giữ tạm để chủ shop đổi trong trang quản trị.
  - `DayOverride`: `date` (khóa chính), `delivery_open/close: time | None`, `order_limit: int | None`. Giá trị `None` nghĩa là dùng mặc định.
  - `@dataclass class EffectiveDay: date: date; delivery: DailyHours; working: DailyHours; order_limit: int`
  - `def get_effective_day(db: Session, d: date) -> EffectiveDay`
  - Endpoints:
    - `GET /shop/days/{date}` (công khai) → `{date, delivery_open, delivery_close, order_limit}` (giờ dạng `"HH:MM"`).
    - `GET /admin/shop/settings`, `PUT /admin/shop/settings`.
    - `PUT /admin/shop/days/{date}`, `DELETE /admin/shop/days/{date}` → 204.
  - Validation: `open < close`, ngược lại 422; `order_limit >= 0` (0 = ngày đó không nhận đơn), ngược lại 422. Override chỉ có một trong hai giờ `delivery_open`/`delivery_close` thì so với giờ mặc định còn lại.

- [x] **Step 1: Viết test thất bại**

```python
# tests/test_shop_settings.py
def test_defaults_from_seed(client):
    assert client.get("/shop/days/2026-02-14").json() == {
        "date": "2026-02-14", "delivery_open": "07:00", "delivery_close": "21:00", "order_limit": 20}

def test_override_one_day_only(admin_client):
    admin_client.put("/admin/shop/days/2026-02-14", json={"order_limit": 60, "delivery_close": "23:00"})
    assert admin_client.get("/shop/days/2026-02-14").json()["order_limit"] == 60
    assert admin_client.get("/shop/days/2026-02-14").json()["delivery_close"] == "23:00"
    assert admin_client.get("/shop/days/2026-02-15").json()["order_limit"] == 20

def test_delete_override_restores_default(admin_client): ...

def test_close_before_open_rejected(admin_client):
    r = admin_client.put("/admin/shop/settings", json={
        "delivery_open": "21:00", "delivery_close": "07:00",
        "working_open": "07:00", "working_close": "21:00", "default_order_limit": 20})
    assert r.status_code == 422

def test_override_close_before_default_open_rejected(admin_client):
    assert admin_client.put("/admin/shop/days/2026-02-14", json={"delivery_close": "06:00"}).status_code == 422

def test_negative_limit_rejected(admin_client):
    assert admin_client.put("/admin/shop/days/2026-02-14", json={"order_limit": -1}).status_code == 422

def test_settings_require_admin(client, make_user, login_as):
    login_as(client, make_user()); assert client.get("/admin/shop/settings").status_code == 403
```
Thêm fixture `admin_client` vào `conftest.py`: `client` đã đăng nhập bằng `make_user(is_admin=True)`. Viết thân test có `...`.

- [x] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_shop_settings.py -v`
Expected: FAIL.

- [x] **Step 3: Cài đặt models, migration (kèm seed), service, router**

- [x] **Step 4: Chạy test**

Run: `uv run alembic upgrade head && uv run pytest -v`
Expected: tất cả pass.

- [x] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: shop settings with per-day overrides"
```

---

### Task 7: Khôi phục mật khẩu qua email

**Files:**
- Create: `backend/app/core/email.py`, migration `alembic/versions/0003_password_reset.py`, `backend/tests/test_password_reset.py`
- Modify: `backend/app/auth/{models,service,router}.py`, `backend/tests/conftest.py` (fixture `outbox`)

**Interfaces:**
- Consumes: `revoke_all_sessions`, `hash_password`, `normalize_email` (Task 4).
- Produces:
  - `class EmailSender(Protocol): def send(self, to: str, subject: str, body: str) -> None`
  - `class SmtpEmailSender` (dùng `smtplib`, cấu hình từ `Settings`); `def get_email_sender() -> EmailSender` (FastAPI dependency).
  - Fixture `outbox: list[tuple[str, str, str]]`: override `get_email_sender` bằng một sender giả chỉ ghi lại thư.
  - `PasswordResetToken`: `id`, `user_id` (FK, cascade), `token_hash` (unique), `expires_at`, `used_at: timestamptz | None`.
  - `POST /auth/password-reset/request` `{email}` → luôn trả 202 `{}`. Nếu email tồn tại thì gửi thư tiếng Việt chứa link `{frontend_url}/dat-lai-mat-khau?token=<token>`.
  - `POST /auth/password-reset/confirm` `{token, new_password}` → 204. Token sai, đã dùng hoặc quá hạn 1 giờ → 400 `"Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn"`. Thành công: đổi mật khẩu, đánh dấu `used_at`, gọi `revoke_all_sessions`.

- [ ] **Step 1: Viết test thất bại**

```python
# tests/test_password_reset.py
def _token_from(outbox): return outbox[-1][2].split("token=")[1].split()[0]

def test_unknown_email_same_response(client, outbox):
    r = client.post("/auth/password-reset/request", json={"email": "khongco@mail.com"})
    assert r.status_code == 202 and r.json() == {} and outbox == []

def test_reset_flow_revokes_sessions(client, make_user, login_as, outbox):
    u = make_user(); login_as(client, u); old = client.cookies.get("fs_session")
    client.post("/auth/password-reset/request", json={"email": " AN@mail.com"})
    assert outbox[-1][0] == "an@mail.com"
    assert client.post("/auth/password-reset/confirm",
                       json={"token": _token_from(outbox), "new_password": "moi12345"}).status_code == 204
    client.cookies.set("fs_session", old); assert client.get("/auth/me").status_code == 401
    assert client.post("/auth/login", json={"email": "an@mail.com", "password": "moi12345"}).status_code == 200

def test_token_single_use(client, make_user, outbox): ...   # dùng lần 2 → 400
def test_token_expires_after_1h(client, make_user, outbox, db): ...  # sửa expires_at về quá khứ → 400
```
Viết thân các test có `...`.

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_password_reset.py -v`
Expected: FAIL.

- [ ] **Step 3: Cài đặt `email.py`, model, migration, endpoints**

- [ ] **Step 4: Chạy test**

Run: `uv run alembic upgrade head && uv run pytest -v`
Expected: tất cả pass.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: password reset via one-time email link"
```

---

### Task 8: Đăng nhập Google

**Files:**
- Create: `backend/app/auth/google.py`, `backend/tests/test_google.py`
- Modify: `backend/app/main.py`, `backend/app/auth/service.py`

**Interfaces:**
- Consumes: `create_session`, `set_session_cookie`, `normalize_email` (Task 4).
- Produces:
  - `def safe_return_to(value: str | None) -> str`: trả `value` nếu bắt đầu bằng `/` và không bắt đầu bằng `//`, ngược lại trả `"/"`.
  - `def find_or_create_google_user(db: Session, email: str, full_name: str) -> User`: tìm theo email đã chuẩn hóa; nếu chưa có thì tạo mới với `password_hash=None`, `phone=None`.
  - `GET /auth/google/login?return_to=` → lưu `safe_return_to(return_to)` vào `request.session`, rồi `oauth.google.authorize_redirect(request, f"{api_base_url}/auth/google/callback")`.
  - `GET /auth/google/callback` → `token = await oauth.google.authorize_access_token(request)`; đọc `token["userinfo"]` (`email`, `name`, `email_verified`). Nếu `email_verified` không phải true → chuyển về `{frontend_url}/dang-nhap?loi=google`. Ngược lại tạo phiên, đặt cookie, chuyển hướng 302 về `{frontend_url}{return_to}`.
  - Đăng ký Authlib client bằng `server_metadata_url="https://accounts.google.com/.well-known/openid-configuration"`, `client_kwargs={"scope": "openid email profile"}`.

- [ ] **Step 1: Viết test thất bại**

```python
# tests/test_google.py
import pytest
from app.auth.google import safe_return_to

@pytest.mark.parametrize("v,exp", [("/tai-khoan", "/tai-khoan"), ("https://evil.com", "/"),
                                    ("//evil.com", "/"), (None, "/"), ("", "/")])
def test_safe_return_to(v, exp): assert safe_return_to(v) == exp

def test_callback_creates_user_and_redirects(client, monkeypatch):
    # monkeypatch oauth.google.authorize_access_token trả
    # {"userinfo": {"email": "An@Gmail.com", "name": "An", "email_verified": True}};
    # đặt session return_to = "/tai-khoan" (gọi /auth/google/login với authorize_redirect đã patch).
    # Gọi /auth/google/callback (follow_redirects=False) → 302,
    # location == "http://localhost:5173/tai-khoan"; /auth/me → email "an@gmail.com", phone None
    ...

def test_callback_links_existing_email_account(client, make_user, monkeypatch): ...
    # đã có user an@gmail.com đăng ký bằng mật khẩu → đăng nhập Google vào cùng tài khoản đó, không tạo user mới

def test_unverified_email_rejected(client, monkeypatch): ...
    # email_verified False → location kết thúc bằng "/dang-nhap?loi=google", không có cookie fs_session
```
Viết thân các test có `...`.

- [ ] **Step 2: Chạy để thấy test thất bại**

Run: `uv run pytest tests/test_google.py -v`
Expected: FAIL.

- [ ] **Step 3: Cài đặt `google.py` và đăng ký router**

- [ ] **Step 4: Chạy toàn bộ test và khởi động thử**

Run: `uv run pytest -v`, sau đó `uv run uvicorn app.main:app --port 8000` và gọi `GET http://localhost:8000/health`.
Expected: tất cả test pass; `/health` trả `{"status":"ok"}`.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat: Google sign-in with safe return path"
```
