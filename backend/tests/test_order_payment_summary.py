import uuid
from datetime import date, timedelta

import pytest
from conftest import product_payload
from orders_helpers import place
from sqlalchemy import event, select

from app.orders.models import Order

UNPAID = {"total": 680000, "paid": 0, "refunded": 0, "outstanding": 680000, "refund_due": 0,
          "status": "chua_thanh_toan"}


@pytest.fixture
def shop(admin_client, bank, clock):
    product = admin_client.post("/admin/products", json=product_payload()).json()
    return product, place(admin_client, product)


def _id(db, token):
    return db.scalars(select(Order.id).where(Order.access_token == token)).one()


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def test_new_order_shows_unpaid_everywhere(admin_client, shop, db):
    _, order = shop
    order_id = _id(db, order["token"])
    assert order["payment"] == UNPAID
    assert admin_client.get(f"/orders/by-token/{order['token']}").json()["payment"] == UNPAID
    lookup = admin_client.post("/orders/lookup", json={"code": order["code"], "contact": "0908112233"})
    assert lookup.json()["payment"] == UNPAID
    assert admin_client.get("/me/orders").json()[0]["payment"] == UNPAID
    assert admin_client.get(f"/admin/orders/{order_id}").json()["payment"] == UNPAID
    assert admin_client.get("/admin/orders").json()[0]["payment"] == UNPAID


def test_customer_sees_the_summary_but_not_the_ledger(admin_client, shop, db):
    _, order = shop
    _pay(admin_client, _id(db, order["token"]), "thu", 204000)
    body = admin_client.get(f"/orders/by-token/{order['token']}").json()
    assert body["payment"]["paid"] == 204000
    assert body["payment"]["status"] == "da_dat_coc"
    assert "entries" not in body and "ledger" not in body and "entries" not in body["payment"]


def test_cancelled_order_shows_what_to_refund(admin_client, shop, db):
    _, order = shop
    order_id = _id(db, order["token"])
    _pay(admin_client, order_id, "thu", 204000)
    admin_client.post(f"/admin/orders/{order_id}/status", json={"status": "da_huy"})
    for body in (admin_client.get(f"/admin/orders/{order_id}").json(),
                 admin_client.get(f"/orders/by-token/{order['token']}").json()):
        assert body["payment"]["outstanding"] == 0
        assert body["payment"]["refund_due"] == 204000


def _statements(db, call):
    seen = []

    def count(conn, cursor, statement, *args):
        seen.append(statement)

    engine = db.get_bind()
    event.listen(engine, "before_cursor_execute", count)
    try:
        call()
    finally:
        event.remove(engine, "before_cursor_execute", count)
    # Cấu hình tiệm được đọc lại cho mỗi đơn từ trước đến nay (không liên quan sổ thanh toán).
    return len([q for q in seen if "FROM shop_settings" not in q])


def test_listing_does_not_query_per_order(admin_client, shop, db):
    product, _ = shop

    def more(count, start):
        for i in range(count):  # mỗi đơn một ngày giao để không chạm giới hạn ngày
            day = date(2099, 2, 14) + timedelta(days=start + i)
            place(admin_client, product, delivery={"date": day.isoformat()})

    more(4, 0)
    few = {path: _statements(db, lambda p=path: admin_client.get(p)) for path in ("/admin/orders", "/me/orders")}
    more(20, 4)
    many = {path: _statements(db, lambda p=path: admin_client.get(p)) for path in ("/admin/orders", "/me/orders")}
    assert many == few
