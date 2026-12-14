from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.auth.models import UserSession

REG = {"email": " An@Mail.com ", "password": "matkhau123", "full_name": "An", "phone": "+84901234567"}


def test_register_normalizes_and_logs_in(client):
    r = client.post("/auth/register", json=REG)
    assert r.status_code == 201
    assert r.json()["email"] == "an@mail.com" and r.json()["phone"] == "0901234567"
    assert client.get("/auth/me").json()["email"] == "an@mail.com"
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "max-age=2592000" in cookie


def test_session_token_is_stored_hashed(client, db):
    client.post("/auth/register", json=REG)
    stored = db.scalars(select(UserSession.token_hash)).one()
    assert len(stored) == 64 and stored != client.cookies.get("fs_session")


def test_duplicate_email_case_insensitive(client):
    client.post("/auth/register", json=REG)
    r = client.post("/auth/register", json={**REG, "email": "an@mail.com"})
    assert r.status_code == 409 and r.json()["detail"] == "Email đã được đăng ký"


def test_password_min_8(client):
    assert client.post("/auth/register", json={**REG, "password": "1234567"}).status_code == 422


def test_bad_phone_rejected(client):
    assert client.post("/auth/register", json={**REG, "phone": "12345"}).status_code == 422


def test_blank_name_rejected(client):
    assert client.post("/auth/register", json={**REG, "full_name": "   "}).status_code == 422


def test_login_wrong_password(client, make_user):
    make_user()
    r = client.post("/auth/login", json={"email": "an@mail.com", "password": "sai"})
    assert r.status_code == 401 and r.json()["detail"] == "Email hoặc mật khẩu không đúng"


def test_login_unknown_email_same_message(client):
    r = client.post("/auth/login", json={"email": "khongco@mail.com", "password": "matkhau123"})
    assert r.status_code == 401 and r.json()["detail"] == "Email hoặc mật khẩu không đúng"


def test_me_requires_login(client):
    r = client.get("/auth/me")
    assert r.status_code == 401 and r.json()["detail"] == "Chưa đăng nhập"


def test_logout_invalidates_old_cookie(client, make_user):
    make_user()
    client.post("/auth/login", json={"email": "AN@mail.com", "password": "matkhau123"})
    token = client.cookies.get("fs_session")
    assert client.post("/auth/logout").status_code == 204
    assert client.cookies.get("fs_session") is None
    client.cookies.set("fs_session", token)
    assert client.get("/auth/me").status_code == 401


def test_expired_session_rejected(client, make_user, login_as, db):
    login_as(client, make_user())
    session = db.scalars(select(UserSession)).one()
    session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
    assert client.get("/auth/me").status_code == 401


def test_update_profile(client, make_user, login_as):
    login_as(client, make_user())
    r = client.patch("/auth/me", json={"full_name": "An Nguyễn"})
    assert r.json()["full_name"] == "An Nguyễn" and r.json()["phone"] == "0901234567"
    assert client.patch("/auth/me", json={"phone": "+84987654321"}).json()["phone"] == "0987654321"


def test_change_password_revokes_other_sessions(app, client, make_user, login_as):
    user = make_user()
    other = TestClient(app)
    login_as(client, user)
    login_as(other, user)
    r = client.post("/auth/me/password",
                    json={"current_password": "matkhau123", "new_password": "moi12345"})
    assert r.status_code == 204
    assert client.get("/auth/me").status_code == 200
    assert other.get("/auth/me").status_code == 401
    assert other.post("/auth/login",
                      json={"email": "an@mail.com", "password": "moi12345"}).status_code == 200


def test_change_password_wrong_current(client, make_user, login_as):
    login_as(client, make_user())
    r = client.post("/auth/me/password",
                    json={"current_password": "sai", "new_password": "moi12345"})
    assert r.status_code == 400
