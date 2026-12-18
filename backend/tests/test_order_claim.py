import pytest
from orders_helpers import place
from sqlalchemy import select

from app.orders.models import Order

NOT_FOUND = (404, "Không tìm thấy đơn hàng")


@pytest.fixture
def guest_order(client, shop_ready):
    return place(client, shop_ready)


def _owner(db, order):
    return db.scalars(select(Order.user_id).where(Order.access_token == order["token"])).one()


def _claim(client, code, contact):
    return client.post("/me/orders/claim", json={"code": code, "contact": contact})


@pytest.fixture
def me(client, make_user, login_as):
    user = make_user(email="an@mail.com")
    login_as(client, user)
    return user


@pytest.mark.parametrize("contact", ["ha@example.com", " HA@Example.com ", "0908112233", "+84 908 112 233"])
def test_claim_with_the_orderers_email_or_phone(client, guest_order, me, db, contact):
    r = _claim(client, guest_order["code"], contact)
    assert r.status_code == 200, r.text
    assert r.json()["token"] == guest_order["token"]
    assert _owner(db, guest_order) == me.id
    assert [o["code"] for o in client.get("/me/orders").json()] == [guest_order["code"]]


@pytest.mark.parametrize("contact", ["khac@example.com", "0900000000", "abc"])
def test_wrong_contact_is_not_found(client, guest_order, me, db, contact):
    r = _claim(client, guest_order["code"], contact)
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND
    assert _owner(db, guest_order) is None


def test_unknown_code_is_not_found(client, guest_order, me):
    r = _claim(client, "HY000000XXXX", "ha@example.com")
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND


def test_claiming_my_own_order_again_changes_nothing(client, guest_order, me, db):
    assert _claim(client, guest_order["code"], "ha@example.com").status_code == 200
    r = _claim(client, guest_order["code"], "ha@example.com")
    assert r.status_code == 200 and _owner(db, guest_order) == me.id


def test_an_order_of_another_account_cannot_be_claimed(client, guest_order, me, make_user, login_as, db):
    assert _claim(client, guest_order["code"], "ha@example.com").status_code == 200
    client.cookies.clear()
    other = make_user(email="binh@mail.com")
    login_as(client, other)
    r = _claim(client, guest_order["code"], "ha@example.com")
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND
    assert _owner(db, guest_order) == me.id


def test_claim_needs_a_signed_in_customer(client, guest_order):
    assert _claim(client, guest_order["code"], "ha@example.com").status_code == 401
