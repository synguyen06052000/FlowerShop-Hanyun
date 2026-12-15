from datetime import timedelta

import pytest
from conftest import product_payload
from orders_helpers import NOW, order_payload, place
from sqlalchemy import select

from app.orders.models import Order

EXPIRED = "Đơn đã quá hạn thanh toán và được hủy."


@pytest.fixture
def shop(admin_client, bank, clock):
    """Admin đã đăng nhập, có một mẫu và một đơn chờ xác nhận."""
    product = admin_client.post("/admin/products", json=product_payload()).json()
    token = place(admin_client, product)["token"]
    return product, token


def _id(db, token):
    return db.scalars(select(Order.id).where(Order.access_token == token)).one()


def _set(client, order_id, status):
    return client.post(f"/admin/orders/{order_id}/status", json={"status": status})


def _refused(response) -> str:
    assert response.status_code == 409, response.text
    return response.json()["detail"]


def test_list_filters_and_sorts(admin_client, shop, db):
    product, _ = shop  # đơn 1: 12/02 lúc 09:00
    later = place(admin_client, product, delivery={"date": "2099-02-13", "time": "08:00"})
    early = place(admin_client, product, delivery={"date": "2099-02-12", "time": "08:00"})

    def times(**params):
        r = admin_client.get("/admin/orders", params=params)
        assert r.status_code == 200, r.text
        return [(o["delivery"]["date"][-2:], o["delivery"]["time"]) for o in r.json()]

    assert times() == [("12", "08:00"), ("12", "09:00"), ("13", "08:00")]
    assert times(date="2099-02-13") == [("13", "08:00")]
    assert times(limit=1, offset=1) == [("12", "09:00")]
    assert _set(admin_client, _id(db, early["token"]), "da_xac_nhan").status_code == 200
    assert times(status="da_xac_nhan") == [("12", "08:00")]
    assert later["code"]
    for bad in ({"limit": 0}, {"limit": 201}, {"offset": -1}, {"status": "la"}):
        assert admin_client.get("/admin/orders", params=bad).status_code == 422


def test_detail_has_history(admin_client, shop, db, make_user):
    order_id = _id(db, shop[1])
    admin_id = admin_client.get("/auth/me").json()["id"]
    detail = _set(admin_client, order_id, "da_xac_nhan").json()
    assert detail == admin_client.get(f"/admin/orders/{order_id}").json()
    assert detail["id"] == order_id and detail["user_id"] == admin_id
    assert [(h["old_status"], h["new_status"], h["actor"], h["actor_id"]) for h in detail["history"]] == [
        (None, "cho_xac_nhan", "khach", admin_id),
        ("cho_xac_nhan", "da_xac_nhan", "admin", admin_id),
    ]


def test_skip_back_and_repeat(admin_client, shop, db):
    order_id = _id(db, shop[1])
    for status in ("dang_giao", "dang_chuan_bi", "dang_chuan_bi", "hoan_thanh", "da_huy", "da_huy"):
        r = _set(admin_client, order_id, status)
        assert (r.status_code, r.json()["status"]) == (200, status), r.text
    assert [h["new_status"] for h in r.json()["history"]] == [
        "cho_xac_nhan", "dang_giao", "dang_chuan_bi", "hoan_thanh", "da_huy"
    ]
    assert _refused(_set(admin_client, order_id, "da_xac_nhan")) == "Đơn đã hủy, không đổi trạng thái được."


def test_cannot_go_back_to_pending(admin_client, shop, db):
    order_id = _id(db, shop[1])
    _set(admin_client, order_id, "da_xac_nhan")
    assert _refused(_set(admin_client, order_id, "cho_xac_nhan")) == "Không chuyển đơn về Chờ xác nhận được."


def test_confirming_an_expired_order_cancels_it(admin_client, shop, db, clock):
    order_id = _id(db, shop[1])
    clock.now = NOW + timedelta(hours=2)
    assert _refused(_set(admin_client, order_id, "da_xac_nhan")) == EXPIRED
    detail = admin_client.get(f"/admin/orders/{order_id}").json()
    assert detail["status"] == "da_huy"
    assert detail["history"][-1]["actor"] == "he_thong" and detail["history"][-1]["actor_id"] is None


def test_cancelling_an_expired_order_is_not_an_error(admin_client, shop, db, clock):
    clock.now = NOW + timedelta(hours=2)
    r = _set(admin_client, _id(db, shop[1]), "da_huy")
    assert (r.status_code, r.json()["status"]) == (200, "da_huy")


def test_change_shipping_fee(admin_client, shop, db):
    order_id = _id(db, shop[1])
    r = admin_client.put(f"/admin/orders/{order_id}/shipping-fee", json={"shipping_fee": 55000})
    assert r.status_code == 200, r.text
    assert r.json()["totals"] == {"items_total": 650000, "shipping_fee": 55000, "total": 705000,
                                  "deposit_amount": 211500}
    assert r.json()["pay_now"] == 211500
    for bad in ({"shipping_fee": -1}, {"shipping_fee": 10_000_001}, {}):
        assert admin_client.put(f"/admin/orders/{order_id}/shipping-fee", json=bad).status_code == 422
    _set(admin_client, order_id, "da_huy")
    r = admin_client.put(f"/admin/orders/{order_id}/shipping-fee", json={"shipping_fee": 0})
    assert _refused(r) == "Đơn đã hủy, không sửa được."


def test_unknown_order_and_bad_input(admin_client, shop):
    assert _set(admin_client, 999999, "da_xac_nhan").status_code == 404
    assert admin_client.get("/admin/orders/999999").status_code == 404
    assert admin_client.get("/admin/orders/99999999999").status_code == 422
    assert _set(admin_client, 1, "la").status_code == 422


def test_customers_are_refused(client, shop_ready, make_user, login_as):
    assert client.post("/orders", json=order_payload(shop_ready)).status_code == 201
    assert client.get("/admin/orders").status_code == 401
    login_as(client, make_user())
    assert client.get("/admin/orders").status_code == 403
    assert _set(client, 1, "da_huy").status_code == 403


def _days(client, **params):
    r = client.get("/admin/orders", params=params)
    assert r.status_code == 200, r.text
    return [o["delivery"]["date"][-2:] for o in r.json()]


def test_filter_by_delivery_range(admin_client, shop):
    product, _ = shop  # đơn giao 12/02
    place(admin_client, product, delivery={"date": "2099-02-14"})
    assert _days(admin_client, delivery_from="2099-02-12", delivery_to="2099-02-13") == ["12"]
    assert _days(admin_client, delivery_from="2099-02-12", delivery_to="2099-02-14") == ["12", "14"]
    assert _days(admin_client, delivery_from="2099-02-13") == ["14"]
    assert _days(admin_client, delivery_to="2099-02-12") == ["12"]


def test_range_conflicts_with_date(admin_client, shop):
    r = admin_client.get("/admin/orders", params={"date": "2099-02-12", "delivery_from": "2099-02-12"})
    assert r.status_code == 422


def test_range_backwards_is_rejected(admin_client, shop):
    r = admin_client.get("/admin/orders", params={"delivery_from": "2099-02-14", "delivery_to": "2099-02-12"})
    assert r.status_code == 422
