import uuid
from datetime import date, datetime, timedelta

import pytest
from conftest import product_payload
from orders_helpers import NOW, order_payload, place
from sqlalchemy import select

from app.core.shop_time import SHOP_TZ
from app.orders import service
from app.orders.models import Order
from app.shop.models import DayOverride

NOT_SYSTEM = "Chỉ khôi phục được đơn do hệ thống tự hủy."
PAST = "Đã quá giờ giao, không khôi phục được."
DAY_FULL = "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác."


@pytest.fixture
def shop(admin_client, bank, clock):
    """Admin đã đăng nhập, một mẫu (tối đa 5 bó/ngày) và một đơn cọc: tổng 680000, cọc 204000."""
    product = admin_client.post("/admin/products", json=product_payload()).json()
    return product, place(admin_client, product)


def _order_id(db, order):
    return db.scalars(select(Order.id).where(Order.access_token == order["token"])).one()


def _expire(db, clock, now=None):
    """Tua tới sau hạn thanh toán (12:00) rồi để bộ quét hủy đơn."""
    clock.now = now or NOW + timedelta(hours=3)
    assert service.expire_unpaid_orders(db, clock.now) >= 1


def _restore(client, order_id):
    return client.post(f"/admin/orders/{order_id}/restore")


def _pay(client, order_id, kind, amount):
    r = client.post(f"/admin/orders/{order_id}/payments", json={
        "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
    assert r.status_code == 201, r.text


def test_restore_an_unpaid_order_waits_for_payment_again(admin_client, shop, db, clock):
    _, order = shop
    order_id = _order_id(db, order)
    _expire(db, clock)
    r = _restore(admin_client, order_id)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "cho_xac_nhan"
    assert datetime.fromisoformat(body["payment_deadline"]) > clock.now
    admin_id = admin_client.get("/auth/me").json()["id"]
    last = body["history"][-1]
    assert (last["old_status"], last["new_status"], last["actor"], last["actor_id"]) == (
        "da_huy", "cho_xac_nhan", "admin", admin_id)


def test_restore_after_the_deposit_arrived_late_confirms_the_order(admin_client, shop, db, clock):
    _, order = shop
    order_id = _order_id(db, order)
    _expire(db, clock)
    _pay(admin_client, order_id, "thu", 204000)  # tiền về muộn: đơn vẫn hủy
    assert admin_client.get(f"/admin/orders/{order_id}").json()["status"] == "da_huy"
    r = _restore(admin_client, order_id)
    assert (r.status_code, r.json()["status"]) == (200, "da_xac_nhan")
    assert r.json()["payment"]["status"] == "da_dat_coc"


def test_a_restored_order_holds_its_slot_again(admin_client, shop, db, clock):
    product, order = shop
    db.merge(DayOverride(date=date(2099, 2, 12), order_limit=1))
    db.commit()
    _expire(db, clock)
    assert _restore(admin_client, _order_id(db, order)).status_code == 200
    r = admin_client.post("/orders", json=order_payload(product))
    assert (r.status_code, r.json()["detail"]) == (409, DAY_FULL)


def test_only_system_cancelled_orders_can_be_restored(admin_client, shop, db):
    product, order = shop
    order_id = _order_id(db, order)
    assert _restore(admin_client, order_id).json()["detail"] == NOT_SYSTEM  # còn sống

    by_customer = place(admin_client, product, delivery={"time": "10:00"})
    assert admin_client.post(f"/orders/by-token/{by_customer['token']}/cancel").status_code == 200
    r = _restore(admin_client, _order_id(db, by_customer))
    assert (r.status_code, r.json()["detail"]) == (409, NOT_SYSTEM)

    r = admin_client.post(f"/admin/orders/{order_id}/status", json={"status": "da_huy"})
    assert r.status_code == 200
    r = _restore(admin_client, order_id)
    assert (r.status_code, r.json()["detail"]) == (409, NOT_SYSTEM)


def test_cannot_restore_after_the_delivery_time(admin_client, shop, db, clock):
    _, order = shop
    _expire(db, clock, datetime(2099, 2, 12, 9, 30, tzinfo=SHOP_TZ))
    r = _restore(admin_client, _order_id(db, order))
    assert (r.status_code, r.json()["detail"]) == (409, PAST)
    assert admin_client.get(f"/admin/orders/{_order_id(db, order)}").json()["status"] == "da_huy"


def test_cannot_restore_when_the_day_is_full(admin_client, shop, db, clock):
    product, order = shop
    order_id = _order_id(db, order)
    _expire(db, clock)
    db.merge(DayOverride(date=date(2099, 2, 12), order_limit=1))
    db.commit()
    place(admin_client, product, delivery={"time": "10:00"})
    r = _restore(admin_client, order_id)
    assert (r.status_code, r.json()["detail"]) == (409, DAY_FULL)
    assert admin_client.get(f"/admin/orders/{order_id}").json()["status"] == "da_huy"


def test_cannot_restore_when_the_product_is_used_up(admin_client, bank, clock, db):
    product = admin_client.post("/admin/products", json=product_payload(daily_limit=1)).json()
    order = place(admin_client, product)
    order_id = _order_id(db, order)
    _expire(db, clock)
    place(admin_client, product, delivery={"time": "10:00"})
    r = _restore(admin_client, order_id)
    assert (r.status_code, r.json()["detail"]) == (409, "Bó Hồng Pastel chỉ còn nhận 0 bó trong ngày này.")


def test_restore_needs_an_admin(admin_client, shop, db, clock, make_user, login_as):
    _, order = shop
    order_id = _order_id(db, order)
    _expire(db, clock)
    admin_client.cookies.clear()
    assert _restore(admin_client, order_id).status_code == 401
    login_as(admin_client, make_user(email="khach@mail.com"))
    assert _restore(admin_client, order_id).status_code == 403


def test_restore_unknown_order(admin_client, shop):
    r = _restore(admin_client, 999999)
    assert (r.status_code, r.json()["detail"]) == (404, "Không tìm thấy đơn hàng")
