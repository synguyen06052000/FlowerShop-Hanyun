import pytest
from authlib.integrations.starlette_client import OAuthError
from fastapi.responses import RedirectResponse
from orders_helpers import place
from sqlalchemy import func, select

from app.auth.google import oauth, safe_return_to
from app.auth.models import User
from app.orders.models import Order


@pytest.mark.parametrize("v,exp", [
    ("/tai-khoan", "/tai-khoan"), ("https://evil.com", "/"), ("//evil.com", "/"),
    ("/\\evil.com", "/"), ("/\t/evil.com", "/"), (None, "/"), ("", "/"),
])
def test_safe_return_to(v, exp):
    assert safe_return_to(v) == exp


@pytest.fixture
def google(monkeypatch):
    """Giả lập Google: ghi lại redirect_uri, trả userinfo do test chọn."""
    state = {"userinfo": {"email": "An@Gmail.com", "name": "An", "email_verified": True}}

    async def authorize_redirect(request, redirect_uri, **kw):
        state["redirect_uri"] = redirect_uri
        return RedirectResponse("https://accounts.google.com/fake", status_code=302)

    async def authorize_access_token(request, **kw):
        if state.get("error"):
            raise OAuthError(error="access_denied")
        return {"userinfo": state["userinfo"]}

    monkeypatch.setattr(oauth.google, "authorize_redirect", authorize_redirect)
    monkeypatch.setattr(oauth.google, "authorize_access_token", authorize_access_token)
    return state


def _sign_in(client, return_to="/tai-khoan"):
    client.get("/auth/google/login", params={"return_to": return_to}, follow_redirects=False)
    return client.get("/auth/google/callback", follow_redirects=False)


def test_callback_creates_user_and_redirects(client, google):
    r = _sign_in(client)
    assert google["redirect_uri"] == "http://localhost:8000/auth/google/callback"
    assert r.status_code == 302 and r.headers["location"] == "http://localhost:5173/tai-khoan"
    me = client.get("/auth/me").json()
    assert me["email"] == "an@gmail.com" and me["phone"] is None and me["full_name"] == "An"


def test_evil_return_to_goes_home(client, google):
    assert _sign_in(client, "//evil.com").headers["location"] == "http://localhost:5173/"


def test_callback_links_existing_email_account(client, make_user, google, db):
    user = make_user(email="an@gmail.com")
    _sign_in(client)
    assert client.get("/auth/me").json()["id"] == user.id
    assert db.scalar(select(func.count()).select_from(User)) == 1


@pytest.mark.parametrize("change", [
    {"userinfo": {"email": "an@gmail.com", "name": "An", "email_verified": False}},
    {"userinfo": None},
    {"error": True},
])
def test_failed_sign_in_goes_back_to_login(client, google, change):
    google.update(change)
    r = _sign_in(client)
    assert r.status_code == 302
    assert r.headers["location"] == "http://localhost:5173/dang-nhap?loi=google"
    assert client.cookies.get("fs_session") is None


def test_google_only_account_cannot_password_login(client, google):
    _sign_in(client)
    client.post("/auth/logout")
    r = client.post("/auth/login", json={"email": "an@gmail.com", "password": ""})
    assert r.status_code == 401


def _guest_order(client, shop_ready, email="Ha@Example.com"):
    return place(client, shop_ready, orderer={"email": email})


def _owner_of(db, order):
    return db.scalars(select(Order.user_id).where(Order.access_token == order["token"])).one()


def test_google_sign_in_attaches_guest_orders_with_the_same_email(client, shop_ready, google, db):
    order = _guest_order(client, shop_ready)
    google["userinfo"] = {"email": "HA@example.com", "name": "Hà", "email_verified": True}
    _sign_in(client)
    me = client.get("/auth/me").json()
    assert _owner_of(db, order) == me["id"]
    assert [o["code"] for o in client.get("/me/orders").json()] == [order["code"]]


def test_orders_placed_later_are_attached_at_the_next_google_sign_in(client, shop_ready, google, db):
    google["userinfo"] = {"email": "ha@example.com", "name": "Hà", "email_verified": True}
    _sign_in(client)
    client.post("/auth/logout")
    order = _guest_order(client, shop_ready)
    assert _owner_of(db, order) is None
    _sign_in(client)
    assert _owner_of(db, order) == client.get("/auth/me").json()["id"]


def test_another_email_is_not_attached(client, shop_ready, google, db):
    order = _guest_order(client, shop_ready, email="khac@example.com")
    _sign_in(client)  # an@gmail.com
    assert _owner_of(db, order) is None


def test_account_with_a_password_is_not_trusted_with_guest_orders(client, shop_ready, make_user, google, db):
    # Người lạ có thể đã đăng ký trước bằng email này và biết mật khẩu.
    order = _guest_order(client, shop_ready)
    make_user(email="ha@example.com")
    google["userinfo"] = {"email": "ha@example.com", "name": "Hà", "email_verified": True}
    _sign_in(client)
    assert _owner_of(db, order) is None


def test_orders_of_another_account_are_not_taken(client, shop_ready, make_user, login_as, google, db):
    login_as(client, make_user(email="chu@mail.com"))
    order = _guest_order(client, shop_ready)
    owner = _owner_of(db, order)
    assert owner is not None
    client.post("/auth/logout")
    google["userinfo"] = {"email": "ha@example.com", "name": "Hà", "email_verified": True}
    _sign_in(client)
    assert _owner_of(db, order) == owner
