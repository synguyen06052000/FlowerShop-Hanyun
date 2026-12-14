"""Dữ liệu chung cho các test đơn hàng. Đồng hồ cố định ở tương lai xa."""

import uuid
from datetime import datetime

from app.core.shop_time import SHOP_TZ

NOW = datetime(2099, 2, 10, 10, 0, tzinfo=SHOP_TZ)
DAY = "2099-02-12"


def order_payload(product, *, items=None, delivery=None, orderer=None, **overrides) -> dict:
    payload = {
        "request_id": str(uuid.uuid4()),
        "items": items or [{"product_id": product["id"], "size": "vua", "qty": 1}],
        "delivery": {
            "date": DAY, "time": "09:00", "name": "Minh Anh", "phone": "0912 345 678",
            "address": "42 Lý Tự Trọng", "card": "Chúc mừng!", **(delivery or {}),
        },
        "orderer": {
            "name": "Thu Hà", "phone": "0908112233", "email": "Ha@Example.com", "note": "",
            **(orderer or {}),
        },
        "pay_mode": "deposit",
        "expected_total": 680000,
    }
    return {**payload, **overrides}


def place(client, product, **overrides) -> dict:
    response = client.post("/orders", json=order_payload(product, **overrides))
    assert response.status_code == 201, response.text
    return response.json()
