import uuid
from datetime import timedelta

import pytest
from conftest import product_payload
from orders_helpers import order_payload, place
from sqlalchemy import select

from app.orders.models import Order


@pytest.fixture
def shop(admin_client, bank, clock):
    """Admin đã đăng nhập, một mẫu và một đơn cọc: tổng 680000, cọc 204000."""
    product = admin_client.post("/admin/products", json=product_payload()).json()
    token = place(admin_client, product)["token"]
    return product, token


def _id(db, token):
    return db.scalars(select(Order.id).where(Order.access_token == token)).one()


def _pay(client, order_id, kind, amount, method="chuyen_khoan", rid=None, note=""):
    return client.post(
        f"/admin/orders/{order_id}/payments",
        json={"request_id": rid or str(uuid.uuid4()), "kind": kind, "amount": amount, "method": method, "note": note},
    )


def _order(client, order_id):
    return client.get(f"/admin/orders/{order_id}").json()


def test_deposit_confirms_the_order(admin_client, shop, db):
    order_id = _id(db, shop[1])
    admin_id = admin_client.get("/auth/me").json()["id"]
    r = _pay(admin_client, order_id, "thu", 204000, note="VCB 14:40")
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["summary"] == {
        "total": 680000, "paid": 204000, "refunded": 0, "outstanding": 476000,
        "refund_due": 0, "status": "da_dat_coc",
    }
    assert [(e["kind"], e["amount"], e["method"], e["actor_id"], e["note"]) for e in body["entries"]] == [
        ("thu", 204000, "chuyen_khoan", admin_id, "VCB 14:40")
    ]
    order = _order(admin_client, order_id)
    assert order["status"] == "da_xac_nhan"
    last = order["history"][-1]
    assert (last["old_status"], last["new_status"], last["actor"], last["actor_id"]) == (
        "cho_xac_nhan", "da_xac_nhan", "admin", admin_id)


def test_below_deposit_does_not_confirm(admin_client, shop, db):
    order_id = _id(db, shop[1])
    assert _pay(admin_client, order_id, "thu", 100000).status_code == 201
    assert _order(admin_client, order_id)["status"] == "cho_xac_nhan"
    assert _pay(admin_client, order_id, "thu", 104000).status_code == 201
    assert _order(admin_client, order_id)["status"] == "da_xac_nhan"


def test_full_mode_needs_full_amount(admin_client, shop, db):
    token = place(admin_client, shop[0], pay_mode="full")["token"]
    order_id = _id(db, token)
    assert _pay(admin_client, order_id, "thu", 204000).status_code == 201
    assert _order(admin_client, order_id)["status"] == "cho_xac_nhan"
    r = _pay(admin_client, order_id, "thu", 476000)
    assert r.json()["summary"]["status"] == "da_thanh_toan_du"
    assert _order(admin_client, order_id)["status"] == "da_xac_nhan"


def test_collect_remaining_on_delivery(admin_client, shop, db):
    order_id = _id(db, shop[1])
    _pay(admin_client, order_id, "thu", 204000)
    r = _pay(admin_client, order_id, "thu", 476000, method="tien_mat")
    assert r.json()["summary"]["outstanding"] == 0
    assert r.json()["summary"]["status"] == "da_thanh_toan_du"
    assert [e["method"] for e in r.json()["entries"]] == ["chuyen_khoan", "tien_mat"]
    assert admin_client.get(f"/admin/orders/{order_id}/payments").json() == r.json()


def test_collect_over_outstanding_is_rejected(admin_client, shop, db):
    order_id = _id(db, shop[1])
    r = _pay(admin_client, order_id, "thu", 680001)
    assert r.status_code == 409
    assert r.json()["detail"] == "Số tiền thu vượt phần còn phải thu (680000đ)."
    assert admin_client.get(f"/admin/orders/{order_id}/payments").json()["entries"] == []


def test_refund_over_collected_is_rejected(admin_client, shop, db):
    order_id = _id(db, shop[1])
    _pay(admin_client, order_id, "thu", 204000)
    r = _pay(admin_client, order_id, "hoan", 204001)
    assert r.status_code == 409
    assert r.json()["detail"] == "Số tiền hoàn vượt số tiền đã thu (204000đ)."


@pytest.mark.parametrize("amount", [0, -5, 10**10 + 1, 3_000_000_000])
def test_amount_bounds(admin_client, shop, db, amount):
    r = _pay(admin_client, _id(db, shop[1]), "thu", amount)
    assert r.status_code in (409, 422), r.text


def test_bad_kind_method_and_note_are_rejected(admin_client, shop, db):
    order_id = _id(db, shop[1])
    assert _pay(admin_client, order_id, "la", 1000).status_code == 422
    assert _pay(admin_client, order_id, "thu", 1000, method="the").status_code == 422
    assert _pay(admin_client, order_id, "thu", 1000, note="x" * 301).status_code == 422
    r = admin_client.post(f"/admin/orders/{order_id}/payments", json={"kind": "thu", "amount": 1, "method": "tien_mat"})
    assert r.status_code == 422  # thiếu request_id


def test_same_request_id_returns_the_first_result(admin_client, shop, db):
    order_id = _id(db, shop[1])
    rid = str(uuid.uuid4())
    first = _pay(admin_client, order_id, "thu", 204000, rid=rid)
    again = _pay(admin_client, order_id, "thu", 204000, rid=rid)
    assert (first.status_code, again.status_code) == (201, 200)
    assert again.json() == first.json()
    assert len(again.json()["entries"]) == 1


def test_request_id_reused_on_another_order_is_refused(admin_client, shop, db):
    other = _id(db, place(admin_client, shop[0])["token"])
    rid = str(uuid.uuid4())
    assert _pay(admin_client, _id(db, shop[1]), "thu", 1000, rid=rid).status_code == 201
    assert _pay(admin_client, other, "thu", 1000, rid=rid).status_code == 409


def test_late_money_after_expiry(admin_client, shop, db, clock):
    order_id = _id(db, shop[1])
    clock.now = clock.now + timedelta(days=1)  # quá hạn thanh toán 2 giờ làm việc
    r = _pay(admin_client, order_id, "thu", 204000)
    assert r.status_code == 201, r.text
    assert _order(admin_client, order_id)["status"] == "da_huy"
    assert r.json()["summary"]["refund_due"] == 204000
    assert r.json()["summary"]["outstanding"] == 0


def test_cancelled_refund_flow(admin_client, shop, db):
    order_id = _id(db, shop[1])
    _pay(admin_client, order_id, "thu", 204000)
    admin_client.post(f"/admin/orders/{order_id}/status", json={"status": "da_huy"})
    ledger = admin_client.get(f"/admin/orders/{order_id}/payments").json()
    assert ledger["summary"]["refund_due"] == 204000
    done = _pay(admin_client, order_id, "hoan", 204000)
    assert done.json()["summary"]["refund_due"] == 0
    assert done.json()["summary"]["status"] == "hoan_toan_bo"


def test_customers_cannot_use_ledger_routes(client, shop_ready, make_user, login_as):
    assert client.post("/orders", json=order_payload(shop_ready)).status_code == 201
    body = {"request_id": str(uuid.uuid4()), "kind": "thu", "amount": 1000, "method": "tien_mat"}
    assert client.get("/admin/orders/1/payments").status_code == 401
    assert client.post("/admin/orders/1/payments", json=body).status_code == 401
    login_as(client, make_user())
    assert client.get("/admin/orders/1/payments").status_code == 403
    assert client.post("/admin/orders/1/payments", json=body).status_code == 403


def test_unknown_order(admin_client, shop):
    assert admin_client.get("/admin/orders/999999/payments").status_code == 404
    assert _pay(admin_client, 999999, "thu", 1000).status_code == 404
    assert admin_client.get("/admin/orders/99999999999/payments").status_code == 422
