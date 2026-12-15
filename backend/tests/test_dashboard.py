import uuid
from datetime import datetime

import pytest
from conftest import product_payload
from orders_helpers import place
from sqlalchemy import select

from app.core.shop_time import SHOP_TZ
from app.orders.models import Order

URL = "/admin/dashboard"


def at(day: str, hour: int, minute: int = 0) -> datetime:
    y, m, d = map(int, day.split("-"))
    return datetime(y, m, d, hour, minute, tzinfo=SHOP_TZ)


@pytest.fixture
def product(admin_client, bank, clock):
    r = admin_client.post("/admin/products", json=product_payload(daily_limit=50))
    assert r.status_code == 201, r.text
    return r.json()


def _id(db, order):
    return db.scalars(select(Order.id).where(Order.access_token == order["token"])).one()


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def _status(client, order_id, status):
    assert client.post(f"/admin/orders/{order_id}/status", json={"status": status}).status_code == 200


def _order(client, db, product, day, status=None, paid=204000, **overrides):
    """Đặt đơn 680000 giao ngày `day` lúc 11:00; thu `paid` rồi đưa tới `status` nếu có."""
    delivery = {"date": day, "time": "11:00", **overrides.pop("delivery", {})}
    order_id = _id(db, place(client, product, delivery=delivery, **overrides))
    if paid:
        _pay(client, order_id, "thu", paid)
    if status:
        _status(client, order_id, status)
    return order_id


def _dash(client):
    r = client.get(URL)
    assert r.status_code == 200, r.text
    return r.json()


def test_empty_dashboard(admin_client, product):
    d = _dash(admin_client)
    assert d["as_of"].startswith("2099-02-10T10:00:00")
    assert d["delivery_today"] == {"total": 0, "done": 0}
    assert d["open_by_status"] == {"cho_xac_nhan": 0, "da_xac_nhan": 0, "dang_chuan_bi": 0, "dang_giao": 0}
    assert d["last_7_days"] == {"hoan_thanh": 0, "da_huy": 0}
    assert d["revenue"] == {"today": 0, "yesterday": 0, "month": 0}
    assert d["cashflow_month"] == {"paid": 0, "refunded": 0, "refund_count": 0}
    assert d["receivable"] == {"outstanding": 0, "refund_due": 0}
    assert [x["date"] for x in d["revenue_7_days"]] == [f"2099-02-{n:02d}" for n in range(4, 11)]
    assert all(x["revenue"] == 0 for x in d["revenue_7_days"])
    assert d["expiring"] == [] and d["top_products_month"] == []


def test_today_counts_and_revenue(admin_client, product, db, clock):
    _order(admin_client, db, product, "2099-02-12", "hoan_thanh")
    _order(admin_client, db, product, "2099-02-12", "hoan_thanh")
    _order(admin_client, db, product, "2099-02-12", "dang_chuan_bi")
    _order(admin_client, db, product, "2099-02-12", "da_huy")
    _order(admin_client, db, product, "2099-02-13", "da_xac_nhan")
    clock.now = at("2099-02-12", 15)
    d = _dash(admin_client)
    assert d["delivery_today"] == {"total": 3, "done": 2}  # đơn hủy không tính
    assert d["revenue"]["today"] == 1360000
    assert d["open_by_status"] == {"cho_xac_nhan": 0, "da_xac_nhan": 1, "dang_chuan_bi": 1, "dang_giao": 0}
    assert d["last_7_days"] == {"hoan_thanh": 2, "da_huy": 1}


def test_yesterday_and_month_revenue(admin_client, product, db, clock):
    _order(admin_client, db, product, "2099-02-11", "hoan_thanh")
    _order(admin_client, db, product, "2099-02-12", "hoan_thanh")
    _order(admin_client, db, product, "2099-02-14", "hoan_thanh")  # chưa tới ngày giao
    clock.now = at("2099-02-12", 15)
    d = _dash(admin_client)
    assert d["revenue"] == {"today": 680000, "yesterday": 680000, "month": 1360000}
    assert [x["date"] for x in d["revenue_7_days"]] == [f"2099-02-{n:02d}" for n in range(6, 13)]
    assert [x["revenue"] for x in d["revenue_7_days"]] == [0, 0, 0, 0, 0, 680000, 680000]


def test_cashflow_month(admin_client, product, db, clock):
    order_id = _order(admin_client, db, product, "2099-02-13", paid=0)
    clock.now = at("2099-01-20", 9)
    _pay(admin_client, order_id, "thu", 100000)  # tháng trước
    clock.now = at("2099-02-10", 10)
    _pay(admin_client, order_id, "thu", 204000)
    _pay(admin_client, order_id, "hoan", 30000)
    clock.now = at("2099-02-11", 10)
    _pay(admin_client, order_id, "hoan", 20000)
    clock.now = at("2099-02-12", 15)
    assert _dash(admin_client)["cashflow_month"] == {"paid": 204000, "refunded": 50000, "refund_count": 2}


def test_receivable_matches_orders_list(admin_client, product, db):
    _order(admin_client, db, product, "2099-02-12", paid=0)
    _order(admin_client, db, product, "2099-02-12")
    cancelled = _order(admin_client, db, product, "2099-02-13", "da_huy")
    _pay(admin_client, cancelled, "hoan", 54000)
    orders = admin_client.get("/admin/orders").json()
    d = _dash(admin_client)
    assert d["receivable"]["outstanding"] == sum(o["payment"]["outstanding"] for o in orders) == 680000 + 476000
    assert d["receivable"]["refund_due"] == sum(o["payment"]["refund_due"] for o in orders) == 150000


def test_expiring_orders(admin_client, product, db, clock):
    first = place(admin_client, product)  # đặt 10:00, hạn 12:00
    clock.now = at("2099-02-10", 10, 30)
    full = place(admin_client, product, pay_mode="full")  # hạn 12:30
    paid = _id(db, place(admin_client, product))
    _pay(admin_client, paid, "thu", 204000)  # đã thu thì không còn trong danh sách
    clock.now = at("2099-02-10", 11)
    expiring = _dash(admin_client)["expiring"]
    assert [(x["code"], x["amount_due"], x["seconds_left"]) for x in expiring] == [
        (first["code"], 204000, 3600), (full["code"], 680000, 5400)]
    assert {"id", "orderer_name", "payment_deadline"} <= set(expiring[0])
    clock.now = at("2099-02-10", 12, 10)  # quá hạn nhưng chưa tới lần quét
    assert [x["seconds_left"] for x in _dash(admin_client)["expiring"]] == [0, 1200]


def test_expiring_shows_at_most_five(admin_client, product):
    for _ in range(6):
        place(admin_client, product)
    assert len(_dash(admin_client)["expiring"]) == 5


def test_top_products_month(admin_client, product, db, clock):
    make = lambda n: admin_client.post("/admin/products", json=product_payload(name=f"Bó {n}", daily_limit=50)).json()
    others = [make(n) for n in range(6)]  # 6 mẫu có đơn; `product` chỉ có đơn đã hủy
    for p in others:
        _order(admin_client, db, p, "2099-02-12", paid=0)
    cancelled = _order(admin_client, db, product, "2099-02-12", paid=0)
    _status(admin_client, cancelled, "da_huy")
    clock.now = at("2099-02-12", 15)
    items = _dash(admin_client)["top_products_month"]
    assert len(items) == 5
    assert product["id"] not in [i["product_id"] for i in items]
    assert items[0]["qty"] == 1 and items[0]["revenue"] == 650000


def test_dashboard_requires_admin(client, make_user, login_as):
    assert client.get(URL).status_code == 401
    login_as(client, make_user())
    assert client.get(URL).status_code == 403
