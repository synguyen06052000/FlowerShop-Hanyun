import uuid

import pytest
from conftest import product_payload
from orders_helpers import place


@pytest.fixture
def product(admin_client, bank, clock):
    return admin_client.post("/admin/products", json=product_payload(daily_limit=50)).json()


def _codes(client, **params):
    r = client.get("/admin/orders", params=params)
    assert r.status_code == 200, r.text
    return sorted(o["code"] for o in r.json())


def test_search_by_code_name_phone_or_email(admin_client, product):
    a = place(admin_client, product)["code"]
    b = place(admin_client, product, orderer={"name": "Lê Quốc Bảo", "phone": "0918224567", "email": "bao@example.com"})["code"]
    assert _codes(admin_client, q=a) == [a]
    assert _codes(admin_client, q=f"#{a.lower()}") == [a]
    assert _codes(admin_client, q="quốc") == [b]
    assert _codes(admin_client, q="0918 224") == [b]
    assert _codes(admin_client, q="BAO@example") == [b]
    assert _codes(admin_client, q="không có ai") == []
    assert _codes(admin_client, q="   ") == sorted([a, b])


def test_search_treats_wildcards_literally(admin_client, product):
    place(admin_client, product)
    assert _codes(admin_client, q="%") == []
    assert _codes(admin_client, q="_") == []


def test_filter_by_payment_status_matches_what_the_list_shows(admin_client, product):
    orders = [place(admin_client, product) for _ in range(5)]
    ids = {o["code"]: o["id"] for o in admin_client.get("/admin/orders").json()}

    def pay(order, kind, amount):
        r = admin_client.post(f"/admin/orders/{ids[order['code']]}/payments", json={
            "request_id": str(uuid.uuid4()), "kind": kind, "amount": amount, "method": "chuyen_khoan"})
        assert r.status_code == 201, r.text

    pay(orders[1], "thu", 204000)  # đã đặt cọc
    pay(orders[2], "thu", 680000)  # đủ
    pay(orders[3], "thu", 680000)
    pay(orders[3], "hoan", 100000)  # hoàn một phần
    pay(orders[4], "thu", 204000)
    pay(orders[4], "hoan", 204000)  # hoàn toàn bộ

    shown = admin_client.get("/admin/orders").json()
    for status in ("chua_thanh_toan", "da_dat_coc", "da_thanh_toan_du", "hoan_mot_phan", "hoan_toan_bo"):
        expected = sorted(o["code"] for o in shown if o["payment"]["status"] == status)
        assert len(expected) == 1, status
        assert _codes(admin_client, payment_status=status) == expected, status
    assert admin_client.get("/admin/orders", params={"payment_status": "la"}).status_code == 422
