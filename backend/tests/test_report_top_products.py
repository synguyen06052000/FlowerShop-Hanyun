import pytest
from conftest import product_payload
from orders_helpers import place
from sqlalchemy import select

from app.orders.models import Order

URL = "/admin/reports/top-products"
WIDE = {"from": "2099-02-01", "to": "2099-02-28"}


@pytest.fixture
def two(admin_client, bank, clock):
    def make(name):
        r = admin_client.post("/admin/products", json=product_payload(name=name, daily_limit=50))
        assert r.status_code == 201, r.text
        return r.json()

    return make("Bó A"), make("Bó B")


def _items(product, size, qty):
    return {"product_id": product["id"], "size": size, "qty": qty}


PRICE = {"nho": 480000, "vua": 650000, "lon": 920000}
SHIPPING = 30000  # phí giao mặc định: đơn 1 bó vừa có tổng 680000


def _place(client, items, day="2099-02-12"):
    total = sum(PRICE[i["size"]] * i["qty"] for i in items) + SHIPPING
    return place(client, None, items=items, delivery={"date": day}, expected_total=total)


def _get(client, **params):
    r = client.get(URL, params=params)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture
def orders(admin_client, two):
    a, b = two
    first = _place(admin_client, [_items(a, "vua", 3), _items(b, "nho", 1)])
    second = _place(admin_client, [_items(a, "vua", 2)], day="2099-02-13")
    return a, b, first, second


def test_ranking_by_qty_and_revenue(admin_client, orders):
    a, b, *_ = orders
    report = _get(admin_client, **WIDE)
    assert report["total_qty"] == 6
    assert report["from"] == "2099-02-01" and report["to"] == "2099-02-28"
    first, second = report["items"]
    assert (first["product_id"], first["name"], first["qty"], first["revenue"]) == (a["id"], "Bó A", 5, 3250000)
    assert first["share"] == 0.8333
    assert (second["product_id"], second["qty"], second["revenue"], second["share"]) == (b["id"], 1, 480000, 0.1667)


def test_cancelled_orders_are_excluded(admin_client, orders, db):
    *_, second = orders
    order_id = db.scalars(select(Order.id).where(Order.access_token == second["token"])).one()
    assert admin_client.post(f"/admin/orders/{order_id}/status", json={"status": "da_huy"}).status_code == 200
    report = _get(admin_client, **WIDE)
    assert report["total_qty"] == 4
    assert report["items"][0]["qty"] == 3


def test_range_uses_delivery_date(admin_client, orders):
    report = _get(admin_client, **{"from": "2099-02-13", "to": "2099-02-20"})
    assert report["total_qty"] == 2
    assert [item["qty"] for item in report["items"]] == [2]
    empty = _get(admin_client, **{"from": "2099-03-01", "to": "2099-03-05"})
    assert empty["items"] == [] and empty["total_qty"] == 0


def test_limit_keeps_total_qty_of_all(admin_client, orders):
    report = _get(admin_client, limit=1, **WIDE)
    assert len(report["items"]) == 1
    assert report["total_qty"] == 6
    assert report["items"][0]["share"] == 0.8333


def test_tie_orders_by_product_id(admin_client, two):
    a, b = two
    _place(admin_client, [_items(b, "vua", 2), _items(a, "vua", 2)])
    assert [item["product_id"] for item in _get(admin_client, **WIDE)["items"]] == [a["id"], b["id"]]


def test_name_is_taken_from_latest_order_line(admin_client, two):
    a, _ = two
    _place(admin_client, [_items(a, "vua", 1)])
    renamed = admin_client.get(f"/admin/products/{a['id']}").json()
    renamed["name"] = "Bó A mới"
    body = {k: renamed[k] for k in ("name", "flowers", "description", "daily_limit", "is_active")}
    body["category_ids"] = [c["id"] for c in renamed["categories"]] if "categories" in renamed else []
    body["sizes"] = [{k: s[k] for k in ("id", "price", "note")} for s in renamed["sizes"]]
    r = admin_client.put(f"/admin/products/{a['id']}", json=body)
    assert r.status_code == 200, r.text
    _place(admin_client, [_items(a, "vua", 1)], day="2099-02-13")
    assert _get(admin_client, **WIDE)["items"][0]["name"] == "Bó A mới"


def test_defaults_and_bad_input(admin_client, orders):
    default = _get(admin_client)  # 1/2 đến 10/02; đơn giao 12 và 13 nằm ngoài
    assert default["items"] == [] and default["from"] == "2099-02-01" and default["to"] == "2099-02-10"
    for params in ({"limit": 0}, {"limit": 51}, {"from": "2099-02-10", "to": "2099-02-01"},
                   {"from": "2070-01-01", "to": "2099-01-01"}, {"from": "abc"},
                   {"from": "9999-12-01", "to": "9999-12-31"}, {"from": "0001-01-01", "to": "0001-01-05"}):
        assert admin_client.get(URL, params=params).status_code == 422


def test_requires_admin(client, make_user, login_as):
    assert client.get(URL).status_code == 401
    login_as(client, make_user())
    assert client.get(URL).status_code == 403


def test_accepts_the_same_long_ranges_as_the_year_report(admin_client, orders):
    report = _get(admin_client, **{"from": "2095-01-01", "to": "2099-12-31"})
    assert report["total_qty"] == 6
