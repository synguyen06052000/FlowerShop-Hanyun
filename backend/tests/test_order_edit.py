import threading
import uuid
from datetime import date, datetime, timedelta

import pytest
from conftest import product_payload
from orders_helpers import DAY, NOW, order_payload, place
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.catalog.models import Product, ProductSize
from app.catalog.service import Conflict
from app.core.shop_time import SHOP_TZ
from app.orders import capacity, service
from app.orders.models import Order
from app.orders.schemas import EditOrderIn, PlaceOrderIn
from app.shop.models import DayOverride, ShopSettings

DAY_FULL = "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác."
TOO_LATE = "Đã quá hạn sửa đơn (trước giờ giao ít nhất 24 giờ)."
FINAL = "Đơn này không sửa được nữa."
PRICE_CHANGED = "Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng."
LESS_THAN_24H = "Cần đặt trước ít nhất 24 giờ so với giờ nhận."


@pytest.fixture
def shop(admin_client, bank, clock):
    """Admin đã đăng nhập, một mẫu (tối đa 5 bó/ngày) và một đơn cọc: tổng 680000, cọc 204000."""
    product = admin_client.post("/admin/products", json=product_payload()).json()
    return product, place(admin_client, product)


def edit_body(product, *, items=None, delivery=None, **overrides) -> dict:
    base = order_payload(product, items=items, delivery=delivery)
    body = {key: base[key] for key in ("items", "delivery", "expected_total")}
    if items is not None:  # order_payload trả mặc định cho danh sách rỗng
        body["items"] = items
    return {**body, "note": "", **overrides}


def _edit(client, order, product, **kwargs):
    return client.put(f"/orders/by-token/{order['token']}", json=edit_body(product, **kwargs))


def _read(client, order):
    return client.get(f"/orders/by-token/{order['token']}").json()


def _items(product, *pairs):
    return [{"product_id": product["id"], "size": size, "qty": qty} for size, qty in pairs]


def _set_day_limit(db, limit, day):
    db.merge(DayOverride(date=date.fromisoformat(day), order_limit=limit))
    db.commit()


def _order_id(db, order):
    return db.scalars(select(Order.id).where(Order.access_token == order["token"])).one()


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def test_edit_changes_everything_and_recomputes_totals(admin_client, shop):
    product, order = shop
    r = _edit(
        admin_client, order, product,
        items=_items(product, ("lon", 1)),
        delivery={"date": "2099-02-13", "address": "7 Nguyễn Huệ"},
        note="Gọi trước khi giao",
        expected_total=950000,
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["totals"]["total"] == 950000 and body["totals"]["deposit_amount"] == 285000
    assert body["delivery"]["date"] == "2099-02-13" and body["delivery"]["address"] == "7 Nguyễn Huệ"
    assert body["orderer"]["note"] == "Gọi trước khi giao"
    assert [(line["size_name"], line["qty"]) for line in body["lines"]] == [("Size Lớn", 1)]
    assert body["edited_at"] is not None
    # Trạng thái, hạn thanh toán, người đặt giữ nguyên.
    assert body["status"] == "cho_xac_nhan" and body["payment_deadline"] == order["payment_deadline"]
    assert body["orderer"]["name"] == "Thu Hà" and body["orderer"]["email"] == "ha@example.com"
    assert _read(admin_client, order)["totals"]["total"] == 950000


def test_edit_keeps_the_original_price_of_existing_lines(admin_client, shop):
    product, order = shop
    sizes = [{"id": "vua", "price": 700000, "note": ""}, {"id": "nho", "price": 480000, "note": ""}]
    assert admin_client.put(f"/admin/products/{product['id']}", json=product_payload(sizes=sizes)).status_code == 200

    r = _edit(admin_client, order, product, items=_items(product, ("vua", 1), ("nho", 1)), expected_total=1160000)
    assert r.status_code == 200, r.text
    prices = {line["size_name"]: line["unit_price"] for line in r.json()["lines"]}
    assert prices == {"Size Vừa": 650000, "Size Nhỏ": 480000}


def test_more_of_an_existing_line_is_priced_as_ordered(admin_client, shop):
    product, order = shop
    sizes = [{"id": "vua", "price": 700000, "note": ""}]
    assert admin_client.put(f"/admin/products/{product['id']}", json=product_payload(sizes=sizes)).status_code == 200
    r = _edit(admin_client, order, product, items=_items(product, ("vua", 2)), expected_total=1330000)
    assert r.status_code == 200, r.text
    assert [(line["unit_price"], line["qty"]) for line in r.json()["lines"]] == [(650000, 2)]


def test_wrong_expected_total_is_refused_and_the_order_stays(admin_client, shop):
    product, order = shop
    r = _edit(admin_client, order, product, items=_items(product, ("lon", 1)), expected_total=680000)
    assert (r.status_code, r.json()["detail"]) == (409, PRICE_CHANGED)
    after = _read(admin_client, order)
    assert after["totals"]["total"] == 680000 and after["edited_at"] is None


def test_edit_exactly_24h_before_is_allowed_and_a_minute_later_is_not(admin_client, shop, clock, db):
    product, order = shop
    db.scalars(select(Order)).one().status = "da_xac_nhan"  # đơn chờ xác nhận đã quá hạn thanh toán thì hết sửa được
    db.commit()
    clock.now = datetime(2099, 2, 11, 9, 0, tzinfo=SHOP_TZ)
    assert _edit(admin_client, order, product, delivery={"address": "Đường mới"}).status_code == 200
    clock.now = datetime(2099, 2, 11, 9, 1, tzinfo=SHOP_TZ)
    r = _edit(admin_client, order, product, delivery={"address": "Đường khác"})
    assert (r.status_code, r.json()["detail"]) == (409, TOO_LATE)
    assert _read(admin_client, order)["delivery"]["address"] == "Đường mới"


@pytest.mark.parametrize("time,ok", [("10:00", True), ("09:59", False)])
def test_new_delivery_time_needs_24h_from_now_too(admin_client, shop, time, ok):
    product, order = shop
    r = _edit(admin_client, order, product, delivery={"date": "2099-02-11", "time": time})
    if ok:
        assert r.status_code == 200, r.text
    else:
        assert (r.status_code, r.json()["detail"]) == (409, LESS_THAN_24H)
        assert _read(admin_client, order)["delivery"]["date"] == DAY


def test_new_delivery_time_must_be_inside_opening_hours(admin_client, shop):
    product, order = shop
    r = _edit(admin_client, order, product, delivery={"time": "21:01"})
    assert (r.status_code, r.json()["detail"]) == (409, "Vui lòng chọn giờ nhận trong khung 07:00 – 21:00.")


@pytest.mark.parametrize("status", ["da_huy", "hoan_thanh"])
def test_finished_orders_cannot_be_edited(admin_client, shop, db, status):
    product, order = shop
    db.scalars(select(Order)).one().status = status
    db.commit()
    r = _edit(admin_client, order, product)
    assert (r.status_code, r.json()["detail"]) == (409, FINAL)


def test_pending_order_past_its_deadline_cannot_be_edited(admin_client, shop, clock):
    product, order = shop
    clock.now = NOW + timedelta(hours=3)  # hạn thanh toán là 12:00
    r = _edit(admin_client, order, product)
    assert (r.status_code, r.json()["detail"]) == (409, FINAL)


def test_moving_to_a_full_day_is_refused_but_a_full_day_can_change_its_time(admin_client, shop, db):
    product, order = shop
    _set_day_limit(db, 1, "2099-02-13")
    place(admin_client, product, delivery={"date": "2099-02-13", "time": "10:00"})
    r = _edit(admin_client, order, product, delivery={"date": "2099-02-13"})
    assert (r.status_code, r.json()["detail"]) == (409, DAY_FULL)
    assert _read(admin_client, order)["delivery"]["date"] == DAY

    # Ngày của chính đơn này đã đầy vì có nó; đổi giờ trong ngày vẫn được.
    _set_day_limit(db, 1, DAY)
    assert _edit(admin_client, order, product, delivery={"time": "10:00"}).status_code == 200


def test_product_limit_does_not_count_the_order_twice(admin_client, bank, clock):
    product = admin_client.post("/admin/products", json=product_payload(daily_limit=2)).json()
    order = place(admin_client, product, items=_items(product, ("vua", 2)), expected_total=1330000)
    assert _edit(admin_client, order, product, items=_items(product, ("vua", 2)), expected_total=1330000,
                 delivery={"address": "Nơi mới"}).status_code == 200
    r = _edit(admin_client, order, product, items=_items(product, ("vua", 3)), expected_total=1980000)
    assert (r.status_code, r.json()["detail"]) == (409, "Bó Hồng Pastel chỉ còn nhận 2 bó trong ngày này.")


def test_hidden_product_can_be_kept_or_reduced_but_not_increased(admin_client, bank, clock):
    product = admin_client.post("/admin/products", json=product_payload()).json()
    order = place(admin_client, product, items=_items(product, ("vua", 2)), expected_total=1330000)
    assert admin_client.put(f"/admin/products/{product['id']}", json=product_payload(is_active=False)).status_code == 200
    gone = "Bó Hồng Pastel không còn bán."

    r = _edit(admin_client, order, product, items=_items(product, ("vua", 3)), expected_total=1980000)
    assert (r.status_code, r.json()["detail"]) == (409, gone)
    r = _edit(admin_client, order, product, items=_items(product, ("vua", 2), ("nho", 1)), expected_total=1810000)
    assert (r.status_code, r.json()["detail"]) == (409, gone)

    assert _edit(admin_client, order, product, items=_items(product, ("vua", 2)), expected_total=1330000).status_code == 200
    assert _edit(admin_client, order, product, items=_items(product, ("vua", 1))).status_code == 200


def test_duplicate_lines_are_summed_and_an_empty_cart_is_invalid(admin_client, shop):
    product, order = shop
    r = _edit(admin_client, order, product, items=_items(product, ("vua", 1), ("vua", 1)), expected_total=1330000)
    assert r.status_code == 200, r.text
    assert [(line["size_name"], line["qty"]) for line in r.json()["lines"]] == [("Size Vừa", 2)]
    assert _edit(admin_client, order, product, items=[]).status_code == 422


def test_unknown_token(admin_client, shop):
    product, _ = shop
    r = _edit(admin_client, {"token": "khong-co"}, product)
    assert (r.status_code, r.json()["detail"]) == (404, "Không tìm thấy đơn hàng")


def test_a_higher_price_raises_what_is_still_owed(admin_client, shop, db):
    product, order = shop
    _pay(admin_client, _order_id(db, order), "thu", 204000)
    r = _edit(admin_client, order, product, items=_items(product, ("lon", 1)), expected_total=950000)
    assert r.status_code == 200, r.text
    assert r.json()["payment"]["outstanding"] == 746000


def test_a_lower_price_after_full_payment_leaves_a_refund_to_make(admin_client, shop, db):
    product, order = shop
    order_id = _order_id(db, order)
    _pay(admin_client, order_id, "thu", 680000)
    r = _edit(admin_client, order, product, items=_items(product, ("nho", 1)), expected_total=510000)
    assert r.status_code == 200, r.text
    assert (r.json()["payment"]["outstanding"], r.json()["payment"]["refund_due"]) == (0, 170000)
    _pay(admin_client, order_id, "hoan", 170000)
    assert _read(admin_client, order)["payment"]["refund_due"] == 0


# --- Hai khách tranh suất cuối: một người đặt mới, một người sửa đơn sang ngày đó. Kết nối thật, tự dọn. ---

RACE_DAY = date(2099, 4, 14)
OTHER_DAY = date(2099, 4, 16)
BANK_FIELDS = ("bank_name", "bank_account_number", "bank_account_holder")


@pytest.fixture
def committed_shop(db_engine):
    with Session(db_engine) as db:
        settings = db.get(ShopSettings, 1)
        old = {field: getattr(settings, field) for field in BANK_FIELDS}
        for field in BANK_FIELDS:
            setattr(settings, field, "123")
        product = Product(slug="suat-sua", name="Suất sửa", flowers="Hoa", description="",
                          daily_limit=10, sizes=[ProductSize(code="vua", price=650000, note="")])
        db.add_all([product, DayOverride(date=RACE_DAY, order_limit=1)])
        db.commit()
        product_id = product.id
    yield product_id
    with Session(db_engine) as db:
        db.execute(delete(Order).where(Order.delivery_date.in_([RACE_DAY, OTHER_DAY])))
        db.execute(delete(DayOverride).where(DayOverride.date == RACE_DAY))
        db.execute(delete(Product).where(Product.id == product_id))
        for field, value in old.items():
            setattr(db.get(ShopSettings, 1), field, value)
        db.commit()


def test_a_new_order_and_an_edit_race_for_the_last_slot(db_engine, committed_shop, clock, monkeypatch):
    product = {"id": committed_shop}
    with Session(db_engine) as db:
        existing, _ = service.place_order(
            db, PlaceOrderIn.model_validate(order_payload(product, delivery={"date": OTHER_DAY.isoformat()})), None)
        token = existing.access_token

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
        body = order_payload(product, delivery={"date": RACE_DAY.isoformat()})
        with Session(db_engine) as db:
            try:
                service.place_order(db, PlaceOrderIn.model_validate(body), None)
                results.append("ok")
            except Conflict as error:
                results.append(str(error))

    def move():
        body = edit_body(product, delivery={"date": RACE_DAY.isoformat()})
        with Session(db_engine) as db:
            try:
                service.edit_order(db, token, EditOrderIn.model_validate(body))
                results.append("ok")
            except Conflict as error:
                results.append(str(error))

    threads = [threading.Thread(target=buy), threading.Thread(target=move)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=20)
    assert sorted(results) == sorted(["ok", DAY_FULL])
    with Session(db_engine) as db:
        moved = db.scalars(select(Order).where(Order.access_token == token)).one()
        assert moved.delivery_date in (RACE_DAY, OTHER_DAY)
        assert db.scalar(select(func.count()).select_from(Order).where(Order.delivery_date == RACE_DAY)) == 1
