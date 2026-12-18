import uuid

import pytest
from conftest import product_payload
from orders_helpers import place
from sqlalchemy import select

from app.orders.models import Order
from app.reports.service import receivable


@pytest.fixture
def shop(admin_client, bank, clock):
    product = admin_client.post("/admin/products", json=product_payload()).json()
    return product


def _id(db, token):
    return db.scalars(select(Order.id).where(Order.access_token == token)).one()


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def test_no_orders_means_zero(db):
    assert receivable(db) == (0, 0)


def test_outstanding_and_refund_due(admin_client, shop, db):
    a = _id(db, place(admin_client, shop)["token"])
    b = _id(db, place(admin_client, shop, delivery={"time": "10:00"})["token"])
    _pay(admin_client, a, "thu", 204000)
    assert receivable(db) == ((680000 - 204000) + 680000, 0)

    assert admin_client.post(f"/admin/orders/{a}/status", json={"status": "da_huy"}).status_code == 200
    assert receivable(db) == (680000, 204000)  # đơn A hết nợ, chuyển sang cần hoàn

    _pay(admin_client, a, "hoan", 204000)
    assert receivable(db) == (680000, 0)
    assert b


def test_receivable_matches_order_list(admin_client, shop, db):
    a = _id(db, place(admin_client, shop)["token"])
    place(admin_client, shop, delivery={"time": "10:00"})
    place(admin_client, shop, delivery={"time": "11:00"})
    _pay(admin_client, a, "thu", 300000)
    c = _id(db, place(admin_client, shop, delivery={"time": "12:00"})["token"])
    _pay(admin_client, c, "thu", 204000)
    admin_client.post(f"/admin/orders/{c}/status", json={"status": "da_huy"})
    _pay(admin_client, c, "hoan", 50000)

    orders = admin_client.get("/admin/orders").json()
    outstanding, refund_due = receivable(db)
    assert outstanding == sum(o["payment"]["outstanding"] for o in orders)
    assert refund_due == sum(o["payment"]["refund_due"] for o in orders)
    assert refund_due == 154000


def test_overpaid_live_order_counts_as_refund_due(admin_client, shop, db):
    a = _id(db, place(admin_client, shop)["token"])
    _pay(admin_client, a, "thu", 680000)
    assert admin_client.put(f"/admin/orders/{a}/shipping-fee", json={"shipping_fee": 0}).status_code == 200

    orders = admin_client.get("/admin/orders").json()
    assert orders[0]["payment"]["refund_due"] == 30000
    assert receivable(db) == (0, 30000)
