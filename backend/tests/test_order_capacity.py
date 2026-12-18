import threading
from datetime import date, timedelta

import pytest
from conftest import product_payload
from orders_helpers import DAY, NOW, order_payload, place
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.catalog.models import Product, ProductSize
from app.catalog.service import Conflict
from app.orders import capacity, service
from app.orders.models import Order
from app.orders.schemas import PlaceOrderIn
from app.shop.models import DayOverride, ShopSettings

DAY_FULL = "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác."


def _set_day_limit(db, limit, day=DAY):
    db.merge(DayOverride(date=date.fromisoformat(day), order_limit=limit))
    db.commit()


def _full_dates(client, start="2099-02-01", end="2099-02-28"):
    r = client.get("/shop/full-dates", params={"from": start, "to": end})
    assert r.status_code == 200, r.text
    return r.json()["dates"]


def _product(admin_client, **overrides):
    r = admin_client.post("/admin/products", json=product_payload(**overrides))
    assert r.status_code == 201, r.text
    return r.json()


def _refused(client, product, **overrides) -> str:
    r = client.post("/orders", json=order_payload(product, **overrides))
    assert r.status_code == 409, r.text
    return r.json()["detail"]


def test_day_order_limit(client, shop_ready, db):
    _set_day_limit(db, 2)
    place(client, shop_ready)
    assert _full_dates(client) == []
    place(client, shop_ready)
    assert _refused(client, shop_ready) == DAY_FULL
    assert _full_dates(client) == [DAY]


def test_closed_day_is_full_without_orders(client, shop_ready, db):
    _set_day_limit(db, 0)
    assert _refused(client, shop_ready) == DAY_FULL
    assert _full_dates(client) == [DAY]


def test_default_limit_zero_fills_the_whole_range(client, clock, db):
    db.get(ShopSettings, 1).default_order_limit = 0
    db.commit()
    assert _full_dates(client, "2099-02-01", "2099-02-03") == ["2099-02-01", "2099-02-02", "2099-02-03"]


@pytest.mark.parametrize("start,end", [
    ("2099-02-02", "2099-02-01"),
    ("2099-01-01", "2100-01-02"),
    ("2099-01-01", "sai"),
])
def test_full_dates_bad_range(client, start, end):
    assert client.get("/shop/full-dates", params={"from": start, "to": end}).status_code == 422


def test_full_dates_at_the_end_of_the_calendar(client):
    assert _full_dates(client, "9999-12-30", "9999-12-31") == []


def test_product_limit_counts_every_order_and_size(admin_client, bank, clock):
    product = _product(
        admin_client,
        daily_limit=3,
        sizes=[{"id": "nho", "price": 480000, "note": ""}, {"id": "vua", "price": 650000, "note": ""}],
    )

    def order(*sizes, total):
        items = [{"product_id": product["id"], "size": size, "qty": qty} for size, qty in sizes]
        return order_payload(product, items=items, expected_total=total)

    assert admin_client.post("/orders", json=order(("vua", 1), ("nho", 1), total=1160000)).status_code == 201
    r = admin_client.post("/orders", json=order(("vua", 2), total=1330000))
    assert r.json()["detail"] == "Bó Hồng Pastel chỉ còn nhận 1 bó trong ngày này."
    assert admin_client.post("/orders", json=order(("nho", 1), total=510000)).status_code == 201


def test_product_closed_on_a_day(admin_client, bank, clock):
    product = _product(admin_client)
    url = f"/admin/products/{product['id']}/days/{DAY}"
    assert admin_client.put(url, json={"limit": 0}).status_code == 200
    message = _refused(admin_client, product)
    assert message == "Bó Hồng Pastel không nhận đặt trong ngày này, vui lòng chọn ngày khác."


def test_cancelled_and_expired_orders_free_the_slot(client, shop_ready, db, clock):
    _set_day_limit(db, 1)
    place(client, shop_ready)
    assert _refused(client, shop_ready) == DAY_FULL
    db.scalars(select(Order)).one().status = "da_huy"
    db.commit()
    token = place(client, shop_ready)["token"]

    # Đúng hạn thanh toán là hết giữ chỗ.
    deadline = client.get(f"/orders/by-token/{token}").json()["payment_deadline"]
    assert deadline.startswith("2099-02-10T12:00:00")
    clock.now = NOW + timedelta(hours=2) - timedelta(seconds=1)
    assert _refused(client, shop_ready) == DAY_FULL
    clock.now = NOW + timedelta(hours=2)
    assert _full_dates(client) == []
    place(client, shop_ready)


def test_confirmed_order_keeps_its_slot_after_the_deadline(client, shop_ready, db, clock):
    _set_day_limit(db, 1)
    place(client, shop_ready)
    db.scalars(select(Order)).one().status = "da_xac_nhan"
    db.commit()
    clock.now = NOW + timedelta(hours=5)
    assert _refused(client, shop_ready) == DAY_FULL


def test_resend_when_the_day_just_filled(client, shop_ready, db):
    _set_day_limit(db, 1)
    body = order_payload(shop_ready)
    first = client.post("/orders", json=body)
    again = client.post("/orders", json=body)
    assert (first.status_code, again.status_code) == (201, 200)
    assert again.json()["code"] == first.json()["code"]


# --- Hai khách tranh suất cuối trên kết nối thật (không qua fixture db), tự dọn. ---

RACE_DAY = date(2099, 3, 14)
BANK_FIELDS = ("bank_name", "bank_account_number", "bank_account_holder")


@pytest.fixture
def committed_shop(db_engine):
    with Session(db_engine) as db:
        settings = db.get(ShopSettings, 1)
        old = {field: getattr(settings, field) for field in BANK_FIELDS}
        for field in BANK_FIELDS:
            setattr(settings, field, "123")
        product = Product(slug="suat-cuoi", name="Suất cuối", flowers="Hoa", description="",
                          daily_limit=10, sizes=[ProductSize(code="vua", price=650000, note="")])
        db.add_all([product, DayOverride(date=RACE_DAY, order_limit=1)])
        db.commit()
        product_id = product.id
    yield product_id
    with Session(db_engine) as db:
        db.execute(delete(Order).where(Order.delivery_date == RACE_DAY))
        db.execute(delete(DayOverride).where(DayOverride.date == RACE_DAY))
        db.execute(delete(Product).where(Product.id == product_id))
        for field, value in old.items():
            setattr(db.get(ShopSettings, 1), field, value)
        db.commit()


def test_two_customers_racing_for_the_last_slot(db_engine, committed_shop, clock, monkeypatch):
    both_counted = threading.Barrier(2)
    real_count = capacity.order_count

    def slow_count(*args):
        count = real_count(*args)
        try:
            # Không khóa thì cả hai luồng cùng tới đây sau khi thấy 0 đơn.
            both_counted.wait(timeout=2)
        except threading.BrokenBarrierError:
            pass
        return count

    monkeypatch.setattr(capacity, "order_count", slow_count)
    results = []

    def buy():
        body = order_payload({"id": committed_shop}, delivery={"date": RACE_DAY.isoformat()})
        with Session(db_engine) as db:
            try:
                service.place_order(db, PlaceOrderIn.model_validate(body), None)
                results.append("ok")
            except Conflict as error:
                results.append(str(error))

    threads = [threading.Thread(target=buy) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=20)
    assert sorted(results) == sorted(["ok", DAY_FULL])


def test_capacity_counts_can_skip_one_order(client, shop_ready, db):
    mine = place(client, shop_ready, items=[{"product_id": shop_ready["id"], "size": "vua", "qty": 2}], expected_total=1330000)
    place(client, shop_ready)
    mine_id = db.scalars(select(Order.id).where(Order.access_token == mine["token"])).one()
    day = date.fromisoformat(DAY)
    assert capacity.order_count(db, day, NOW) == 2
    assert capacity.order_count(db, day, NOW, exclude_order_id=mine_id) == 1
    assert capacity.ordered_qty(db, day, NOW) == {shop_ready["id"]: 3}
    assert capacity.ordered_qty(db, day, NOW, exclude_order_id=mine_id) == {shop_ready["id"]: 1}
