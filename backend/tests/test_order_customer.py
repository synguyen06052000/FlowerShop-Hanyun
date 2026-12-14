from datetime import datetime, timedelta

import pytest
from orders_helpers import DAY, NOW, place
from sqlalchemy import select

from app.core.shop_time import SHOP_TZ
from app.orders.models import Order, OrderStatusHistory
from app.shop.models import DayOverride

NOT_FOUND = (404, "Không tìm thấy đơn hàng")
TOO_LATE = "Đã quá hạn hủy đơn (trước giờ giao ít nhất 24 giờ)."
FINAL = "Đơn này không hủy được nữa."
DELIVERY_AT = datetime(2099, 2, 12, 9, 0, tzinfo=SHOP_TZ)


def _lookup(client, code, contact):
    return client.post("/orders/lookup", json={"code": code, "contact": contact})


def _cancel(client, order):
    return client.post(f"/orders/by-token/{order['token']}/cancel")


def _set_status(db, status):
    db.scalars(select(Order)).one().status = status
    db.commit()


@pytest.mark.parametrize("contact", ["0908112233", "+84 908 112 233", " HA@example.com "])
def test_lookup_by_orderer_contact(client, shop_ready, contact):
    order = place(client, shop_ready)
    r = _lookup(client, f" {order['code'].lower()} ", contact)
    assert r.status_code == 200, r.text
    assert r.json()["token"] == order["token"]


@pytest.mark.parametrize("contact", ["0912345678", "0900000000", "khac@example.com", "abc", "a@b"])
def test_lookup_mismatch_is_indistinguishable(client, shop_ready, contact):
    order = place(client, shop_ready)
    r = _lookup(client, order["code"], contact)
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND


def test_lookup_unknown_code(client, shop_ready):
    place(client, shop_ready)
    r = _lookup(client, "HY000000XXXX", "0908112233")
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND


def test_my_orders(client, shop_ready, make_user, login_as, clock):
    assert client.get("/me/orders").status_code == 401
    place(client, shop_ready)  # đơn khách vãng lai
    login_as(client, make_user())
    first = place(client, shop_ready)
    clock.now = NOW + timedelta(minutes=1)
    second = place(client, shop_ready)
    assert [o["code"] for o in client.get("/me/orders").json()] == [second["code"], first["code"]]


def test_cancel_exactly_24h_before(client, shop_ready, db, clock):
    order = place(client, shop_ready)
    _set_status(db, "da_xac_nhan")
    clock.now = DELIVERY_AT - timedelta(hours=24)
    assert client.get(f"/orders/by-token/{order['token']}").json()["can_cancel"] is True
    r = _cancel(client, order)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "da_huy" and r.json()["can_cancel"] is False
    entry = db.scalars(select(OrderStatusHistory).order_by(OrderStatusHistory.id.desc())).first()
    assert (entry.old_status, entry.new_status, entry.actor) == ("da_xac_nhan", "da_huy", "khach")
    again = _cancel(client, order)
    assert (again.status_code, again.json()["detail"]) == (409, FINAL)


def test_cancel_too_late(client, shop_ready, db, clock):
    order = place(client, shop_ready)
    _set_status(db, "da_xac_nhan")
    clock.now = DELIVERY_AT - timedelta(hours=24) + timedelta(minutes=1)
    assert client.get(f"/orders/by-token/{order['token']}").json()["can_cancel"] is False
    r = _cancel(client, order)
    assert (r.status_code, r.json()["detail"]) == (409, TOO_LATE)


@pytest.mark.parametrize("status,hours", [("hoan_thanh", 0), ("cho_xac_nhan", 2)])
def test_done_or_expired_cannot_be_cancelled(client, shop_ready, db, clock, status, hours):
    order = place(client, shop_ready)
    _set_status(db, status)
    clock.now = NOW + timedelta(hours=hours)
    assert client.get(f"/orders/by-token/{order['token']}").json()["can_cancel"] is False
    r = _cancel(client, order)
    assert (r.status_code, r.json()["detail"]) == (409, FINAL)


def test_cancel_unknown_token(client):
    r = client.post("/orders/by-token/sai/cancel")
    assert (r.status_code, r.json()["detail"]) == NOT_FOUND


def test_cancel_frees_the_slot(client, shop_ready, db):
    db.add(DayOverride(date=DELIVERY_AT.date(), order_limit=1))
    db.commit()
    order = place(client, shop_ready)
    assert _cancel(client, order).status_code == 200
    place(client, shop_ready)


def test_timeline(client, shop_ready, db, clock):
    order = place(client, shop_ready)
    assert [(e["status"], e["at"]) for e in order["timeline"]] == [
        ("cho_xac_nhan", "2099-02-10T10:00:00+07:00")
    ]
    # Admin đi tới "đang giao" rồi lùi về "đang chuẩn bị"; xác nhận hai lần.
    stored = db.scalars(select(Order)).one()
    for minute, status in enumerate(
        ["da_xac_nhan", "dang_chuan_bi", "dang_giao", "da_xac_nhan", "dang_chuan_bi"], start=1
    ):
        stored.history.append(OrderStatusHistory(
            old_status=stored.status, new_status=status, actor="admin",
            changed_at=NOW + timedelta(minutes=minute),
        ))
        stored.status = status
    db.commit()
    timeline = client.get(f"/orders/by-token/{order['token']}").json()["timeline"]
    assert [(e["status"], e["at"][11:16]) for e in timeline] == [
        ("cho_xac_nhan", "10:00"), ("da_xac_nhan", "10:04"), ("dang_chuan_bi", "10:05")
    ]
    assert all(set(e) == {"status", "at"} for e in timeline)

    cancelled = _cancel(client, order).json()
    assert [e["status"] for e in cancelled["timeline"]] == ["cho_xac_nhan", "da_huy"]
    assert DAY == cancelled["delivery"]["date"]
