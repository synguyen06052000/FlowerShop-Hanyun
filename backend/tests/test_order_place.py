import re

import pytest
from conftest import product_payload
from orders_helpers import DAY, order_payload, place
from sqlalchemy import func, select

from app.orders.models import Order, OrderStatusHistory
from app.shop.models import ShopSettings


def _count(db):
    return db.scalar(select(func.count()).select_from(Order))


def test_guest_order(client, shop_ready, db):
    o = place(client, shop_ready)
    assert re.fullmatch(r"HY990210[2-9A-HJ-NP-Z]{4}", o["code"]) and len(o["token"]) == 43
    assert o["status"] == "cho_xac_nhan" and o["pay_mode"] == "deposit"
    assert o["totals"] == {"items_total": 650000, "shipping_fee": 30000, "total": 680000,
                           "deposit_amount": 204000}
    assert o["pay_now"] == 204000
    assert o["payment_deadline"].startswith("2099-02-10T12:00:00")
    assert o["delivery"] == {"date": DAY, "time": "09:00", "name": "Minh Anh", "phone": "0912345678",
                             "address": "42 Lý Tự Trọng", "card": "Chúc mừng!"}
    assert o["orderer"]["email"] == "ha@example.com"
    assert o["lines"] == [{"product_name": "Bó Hồng Pastel", "size_name": "Size Vừa",
                           "unit_price": 650000, "qty": 1}]
    assert o["bank"] == {"name": "Ngân hàng thử", "account_number": "0123456789",
                         "account_holder": "TIEM HOA"}
    stored = db.scalars(select(Order)).one()
    assert stored.user_id is None
    history = db.scalars(select(OrderStatusHistory)).one()
    assert (history.old_status, history.new_status, history.actor) == (None, "cho_xac_nhan", "khach")


def test_pay_in_full(client, shop_ready):
    assert place(client, shop_ready, pay_mode="full")["pay_now"] == 680000


def test_logged_in_order_belongs_to_user(client, shop_ready, make_user, login_as, db):
    user = make_user()
    login_as(client, user)
    place(client, shop_ready)
    assert db.scalars(select(Order.user_id)).one() == user.id


def test_duplicate_lines_are_merged(client, shop_ready):
    line = {"product_id": shop_ready["id"], "size": "vua", "qty": 1}
    o = place(client, shop_ready, items=[line, line], expected_total=1330000)
    assert [(item["qty"], item["unit_price"]) for item in o["lines"]] == [(2, 650000)]


def test_old_order_keeps_its_price(admin_client, shop_ready, login_as, make_user):
    token = place(admin_client, shop_ready)["token"]
    login_as(admin_client, make_user(email="chu2@shop.vn", is_admin=True))
    body = product_payload(name="Đổi tên", sizes=[{"id": "vua", "price": 999000, "note": ""}])
    assert admin_client.put(f"/admin/products/{shop_ready['id']}", json=body).status_code == 200
    line = admin_client.get(f"/orders/by-token/{token}").json()["lines"][0]
    assert line["product_name"] == "Bó Hồng Pastel" and line["unit_price"] == 650000


def test_exactly_24h_ahead_is_accepted(client, shop_ready):
    place(client, shop_ready, delivery={"date": "2099-02-11", "time": "10:00"})


@pytest.mark.parametrize("change,message", [
    ({"delivery": {"time": "21:01"}}, "Vui lòng chọn giờ nhận trong khung 07:00 – 21:00."),
    ({"delivery": {"date": "2099-02-11", "time": "09:59"}}, "Cần đặt trước ít nhất 24 giờ so với giờ nhận."),
    ({"delivery": {"date": "2020-01-01"}}, "Cần đặt trước ít nhất 24 giờ so với giờ nhận."),
    ({"delivery": {"date": "9999-12-31"}}, "Chỉ nhận đặt trước tối đa 1 năm."),
    ({"expected_total": 500000}, "Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng."),
    ({"items": [{"product_id": 999999, "size": "vua", "qty": 1}]}, "Sản phẩm không còn bán."),
])
def test_rejections(client, shop_ready, db, change, message):
    r = client.post("/orders", json=order_payload(shop_ready, **change))
    assert (r.status_code, r.json()["detail"]) == (409, message)
    assert _count(db) == 0


def test_hidden_product_or_missing_size_rejected(client, shop_ready, login_as, make_user):
    login_as(client, make_user(email="chu2@shop.vn", is_admin=True))
    url = f"/admin/products/{shop_ready['id']}"
    for body in (
        product_payload(is_active=False),
        product_payload(sizes=[{"id": "nho", "price": 480000, "note": ""}]),
    ):
        assert client.put(url, json=body).status_code == 200
        r = client.post("/orders", json=order_payload(shop_ready))
        assert (r.status_code, r.json()["detail"]) == (409, "Bó Hồng Pastel không còn bán.")


def test_no_bank_account_no_orders(client, shop_ready, db):
    db.get(ShopSettings, 1).bank_account_number = ""
    db.commit()
    r = client.post("/orders", json=order_payload(shop_ready))
    assert r.json()["detail"] == "Tiệm chưa cấu hình tài khoản nhận tiền, vui lòng liên hệ tiệm."


def test_resending_returns_the_same_order(client, shop_ready, db):
    body = order_payload(shop_ready)
    first = client.post("/orders", json=body)
    again = client.post("/orders", json=body)
    assert (first.status_code, again.status_code) == (201, 200)
    assert again.json()["code"] == first.json()["code"] and _count(db) == 1


def test_read_by_token(client, shop_ready):
    o = place(client, shop_ready)
    assert client.get(f"/orders/by-token/{o['token']}").json()["code"] == o["code"]
    for bad in ("sai", "a%00b"):
        r = client.get(f"/orders/by-token/{bad}")
        assert (r.status_code, r.json()["detail"]) == (404, "Không tìm thấy đơn hàng")


@pytest.mark.parametrize("change", [
    {"items": [{"product_id": 1, "size": "vua", "qty": 0}]},
    {"items": [{"product_id": 1, "size": "vua", "qty": 100}]},
    {"items": [{"product_id": 1, "size": "xl", "qty": 1}]},
    {"items": [{"product_id": 99_999_999_999, "size": "vua", "qty": 1}]},
    {"items": [{"product_id": 1, "size": "vua", "qty": 1}] * 51},
    {"delivery": {"card": "a\x00"}},
    {"delivery": {"card": "a" * 301}},
    {"delivery": {"name": "  "}},
    {"delivery": {"phone": "123"}},
    {"delivery": {"time": "09:00+07:00"}},
    {"delivery": {"date": "2099-13-01"}},
    {"orderer": {"email": "khong-phai"}},
    {"request_id": "khong-phai-uuid"},
    {"pay_mode": "sau"},
    {"expected_total": -1},
])
def test_malformed_input(client, shop_ready, db, change):
    assert client.post("/orders", json=order_payload(shop_ready, **change)).status_code == 422
    assert _count(db) == 0


def test_total_beyond_the_database_range_is_refused(admin_client, bank, clock, db):
    body = product_payload(sizes=[{"id": "vua", "price": 1_000_000_000, "note": ""}])
    product = admin_client.post("/admin/products", json=body).json()
    items = [{"product_id": product["id"], "size": "vua", "qty": 3}]
    r = admin_client.post(
        "/orders", json=order_payload(product, items=items, expected_total=3_000_030_000)
    )
    assert (r.status_code, r.json()["detail"]) == (
        409, "Đơn hàng có giá trị quá lớn, vui lòng liên hệ tiệm."
    )
    assert _count(db) == 0


def test_new_order_has_not_been_edited(client, shop_ready):
    order = place(client, shop_ready)
    assert "edited_at" in order and order["edited_at"] is None
