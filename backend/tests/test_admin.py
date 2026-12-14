import pytest
from fastapi import Depends
from sqlalchemy import func, select

from app.auth.deps import require_admin
from app.auth.models import User
from app.auth.security import verify_password
from app.auth.service import create_session, find_session_user
from app.cli import create_admin, main


def test_require_admin(app, client, make_user, login_as):
    @app.get("/_test/admin-only", dependencies=[Depends(require_admin)])
    def admin_only():
        return {}

    assert client.get("/_test/admin-only").status_code == 401
    login_as(client, make_user())
    r = client.get("/_test/admin-only")
    assert r.status_code == 403 and r.json()["detail"] == "Không có quyền quản trị"
    client.post("/auth/logout")
    login_as(client, make_user(email="chu@shop.vn", is_admin=True))
    assert client.get("/_test/admin-only").status_code == 200


def test_create_admin_new_account(db):
    user = create_admin(db, "chu@shop.vn", "matkhaumoi1", "Chủ shop")
    assert user.is_admin and verify_password("matkhaumoi1", user.password_hash)


def test_create_admin_promotes_existing(db, make_user):
    old = make_user(email="chu@shop.vn")
    token = create_session(db, old)
    user = create_admin(db, " Chu@Shop.vn ", "matkhaumoi1", "Chủ shop")
    assert user.id == old.id and user.is_admin
    assert verify_password("matkhaumoi1", user.password_hash)
    # Mật khẩu bị đặt lại nên phiên cũ không được hưởng quyền admin.
    assert find_session_user(db, token) is None


@pytest.mark.parametrize("email,password", [("chu@shop.vn", "1234567"), ("khong-phai-email", "matkhaumoi1")])
def test_cli_rejects_invalid_input(db, monkeypatch, email, password):
    monkeypatch.setattr("app.cli.getpass", lambda *a: password)
    with pytest.raises(SystemExit):
        main(["create-admin", "--email", email, "--full-name", "Chủ shop"])
    assert db.scalar(select(func.count()).select_from(User)) == 0
