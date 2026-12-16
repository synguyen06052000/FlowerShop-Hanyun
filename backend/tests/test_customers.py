from datetime import timedelta

import pytest
from conftest import product_payload
from orders_helpers import place

BAO = {"name": "Lê Quốc Bảo", "phone": "0918224567", "email": "bao@example.com"}


@pytest.fixture
def product(admin_client, bank, clock):
    return admin_client.post("/admin/products", json=product_payload(daily_limit=50)).json()


def _customers(client, **params):
    r = client.get("/admin/customers", params=params)
    assert r.status_code == 200, r.text
    return r.json()


def test_groups_orders_by_orderer_email_newest_first(admin_client, product, make_user, clock):
    make_user("ha@example.com")
    place(admin_client, product, orderer={"name": "Thu Hà cũ", "phone": "0900000000"})
    clock.now += timedelta(minutes=1)
    place(admin_client, product, orderer=BAO)
    clock.now += timedelta(minutes=1)
    last = place(admin_client, product)
    ids = {o["code"]: o["id"] for o in admin_client.get("/admin/orders").json()}
    assert admin_client.post(f"/admin/orders/{ids[last['code']]}/status", json={"status": "da_huy"}).status_code == 200

    assert _customers(admin_client) == [
        {
            "email": "ha@example.com", "name": "Thu Hà", "phone": "0908112233", "is_member": True,
            # Đơn đã hủy vẫn đếm nhưng không tính vào chi tiêu.
            "order_count": 2, "total_spent": 680000,
        },
        {"email": "bao@example.com", "name": "Lê Quốc Bảo", "phone": "0918224567", "is_member": False,
         "order_count": 1, "total_spent": 680000},
    ]


def test_searches_name_phone_and_email_keeping_whole_totals(admin_client, product, clock):
    place(admin_client, product, orderer={"name": "Thu Hà cũ"})
    clock.now += timedelta(minutes=1)
    place(admin_client, product)
    place(admin_client, product, orderer=BAO)
    for q in ("cũ", "0908 112", "HA@ex"):
        assert [(c["email"], c["order_count"]) for c in _customers(admin_client, q=q)] == [("ha@example.com", 2)], q
    assert _customers(admin_client, q="%") == []


def test_pages_and_lists_one_customers_orders_by_exact_email(admin_client, product, clock):
    mine = place(admin_client, product, orderer=BAO)["code"]
    clock.now += timedelta(minutes=1)
    place(admin_client, product, orderer={**BAO, "email": "quocbao@example.com"})
    assert [c["email"] for c in _customers(admin_client, limit=1, offset=1)] == ["bao@example.com"]
    r = admin_client.get("/admin/orders", params={"orderer_email": "Bao@Example.com"})
    assert [o["code"] for o in r.json()] == [mine]


def test_customers_are_for_admins_only(client):
    assert client.get("/admin/customers").status_code == 401
