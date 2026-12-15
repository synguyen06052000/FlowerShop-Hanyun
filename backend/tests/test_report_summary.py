import uuid
from datetime import datetime

import pytest
from conftest import product_payload
from orders_helpers import place
from sqlalchemy import select

from app.core.shop_time import SHOP_TZ
from app.orders.models import Order

URL = "/admin/reports/summary"


def at(day: str, hour: int, minute: int = 0) -> datetime:
    y, m, d = map(int, day.split("-"))
    return datetime(y, m, d, hour, minute, tzinfo=SHOP_TZ)


@pytest.fixture
def product(admin_client, bank, clock):
    return admin_client.post("/admin/products", json=product_payload()).json()


def _id(db, order):
    return db.scalars(select(Order.id).where(Order.access_token == order["token"])).one()


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def _status(client, order_id, status):
    assert client.post(f"/admin/orders/{order_id}/status", json={"status": status}).status_code == 200


def _report(client, **params):
    r = client.get(URL, params=params)
    assert r.status_code == 200, r.text
    return r.json()


def _rows(report):
    return {row["period"]: row for row in report["rows"]}


def _complete(client, db, product, delivery_date):
    order_id = _id(db, place(client, product, delivery={"date": delivery_date}))
    _pay(client, order_id, "thu", 204000)
    _status(client, order_id, "hoan_thanh")
    return order_id


def test_revenue_by_delivery_day(admin_client, product, db):
    _complete(admin_client, db, product, "2099-02-12")
    _complete(admin_client, db, product, "2099-02-12")
    _complete(admin_client, db, product, "2099-02-13")
    pending = _id(db, place(admin_client, product, delivery={"date": "2099-02-12"}))
    _pay(admin_client, pending, "thu", 204000)  # mới xác nhận, chưa hoàn thành

    report = _report(admin_client, granularity="day", **{"from": "2099-02-11", "to": "2099-02-14"})
    assert [row["period"] for row in report["rows"]] == ["2099-02-11", "2099-02-12", "2099-02-13", "2099-02-14"]
    rows = _rows(report)
    assert (rows["2099-02-12"]["orders_done"], rows["2099-02-12"]["revenue"]) == (2, 1360000)
    assert (rows["2099-02-13"]["orders_done"], rows["2099-02-13"]["revenue"]) == (1, 680000)
    assert rows["2099-02-11"]["revenue"] == rows["2099-02-14"]["revenue"] == 0
    assert report["totals"]["orders_done"] == 3
    assert report["totals"]["revenue"] == 2040000
    assert report["from"] == "2099-02-11" and report["to"] == "2099-02-14"


def test_cashflow_by_recorded_day(admin_client, product, db, clock):
    clock.now = at("2099-02-10", 23, 30)
    order_id = _id(db, place(admin_client, product, delivery={"date": "2099-02-13"}))
    _pay(admin_client, order_id, "thu", 204000)  # 23:30 ngày 10 giờ VN vẫn là ngày 10
    clock.now = at("2099-02-11", 0, 10)
    _pay(admin_client, order_id, "thu", 476000)
    _pay(admin_client, order_id, "hoan", 100000)

    report = _report(admin_client, granularity="day", **{"from": "2099-02-10", "to": "2099-02-11"})
    rows = _rows(report)
    assert (rows["2099-02-10"]["paid"], rows["2099-02-10"]["refunded"]) == (204000, 0)
    assert (rows["2099-02-11"]["paid"], rows["2099-02-11"]["refunded"]) == (476000, 100000)
    totals = report["totals"]
    assert (totals["paid"], totals["refunded"], totals["net_cashflow"]) == (680000, 100000, 580000)


def test_month_and_year_granularity(admin_client, product, db, clock):
    clock.now = at("2099-02-10", 23, 30)
    order_id = _id(db, place(admin_client, product, delivery={"date": "2099-02-13"}))
    _pay(admin_client, order_id, "thu", 204000)
    _status(admin_client, order_id, "hoan_thanh")

    month = _report(admin_client, granularity="month", **{"from": "2099-01-01", "to": "2099-03-31"})
    assert [row["period"] for row in month["rows"]] == ["2099-01", "2099-02", "2099-03"]
    assert [(row["revenue"], row["paid"]) for row in month["rows"]] == [(0, 0), (680000, 204000), (0, 0)]
    year = _report(admin_client, granularity="year", **{"from": "2098-05-01", "to": "2099-12-31"})
    assert [(row["period"], row["revenue"], row["paid"]) for row in year["rows"]] == [
        ("2098", 0, 0), ("2099", 680000, 204000)]


def test_month_boundary_uses_vn_time(admin_client, product, db, clock):
    order_id = _id(db, place(admin_client, product))
    clock.now = at("2099-01-31", 23, 30)  # 16:30 UTC ngày 31
    _pay(admin_client, order_id, "thu", 204000)
    clock.now = at("2099-02-01", 0, 30)  # 17:30 UTC ngày 31, nhưng đã sang tháng 2 giờ VN
    _pay(admin_client, order_id, "thu", 476000)

    month = _rows(_report(admin_client, granularity="month", **{"from": "2099-01-01", "to": "2099-02-28"}))
    assert month["2099-01"]["paid"] == 204000
    assert month["2099-02"]["paid"] == 476000
    day = _rows(_report(admin_client, granularity="day", **{"from": "2099-01-31", "to": "2099-02-01"}))
    assert (day["2099-01-31"]["paid"], day["2099-02-01"]["paid"]) == (204000, 476000)


def test_empty_report_is_zeros(admin_client, product):
    report = _report(admin_client)
    assert report["granularity"] == "day"
    assert [row["period"] for row in report["rows"]][0] == "2099-02-04"
    assert [row["period"] for row in report["rows"]][-1] == "2099-02-10"
    assert len(report["rows"]) == 7
    assert all(row["revenue"] == row["paid"] == row["refunded"] == row["orders_done"] == 0 for row in report["rows"])
    assert report["totals"] == {"orders_done": 0, "revenue": 0, "paid": 0, "refunded": 0, "net_cashflow": 0}
    assert report["receivable"] == {"outstanding": 0, "refund_due": 0}


def test_receivable_is_a_snapshot(admin_client, product, db):
    place(admin_client, product)
    report = _report(admin_client, **{"from": "2099-03-01", "to": "2099-03-02"})
    assert report["totals"]["revenue"] == 0
    assert report["receivable"] == {"outstanding": 680000, "refund_due": 0}


@pytest.mark.parametrize("params", [
    {"from": "2099-02-10", "to": "2099-02-01"},
    {"granularity": "week"},
    {"from": "abc"},
    {"from": "2098-01-01", "to": "2099-02-10"},  # hơn 366 ngày
    {"granularity": "year", "from": "2070-01-01", "to": "2099-01-01"},
    {"from": "9999-12-01", "to": "9999-12-31"},  # ngày cuối cùng của lịch làm phép +1 ngày tràn số
    {"from": "0001-01-01", "to": "0001-01-05"},
])
def test_bad_ranges_are_422(admin_client, product, params):
    assert admin_client.get(URL, params=params).status_code == 422


def test_requires_admin(client, make_user, login_as):
    assert client.get(URL).status_code == 401
    login_as(client, make_user())
    assert client.get(URL).status_code == 403
