from datetime import timedelta

from app.core.shop_time import now_vn


def test_lists_upcoming_special_days_with_what_applies(admin_client):
    today = now_vn().date()
    later, soon, past = today + timedelta(days=40), today + timedelta(days=3), today - timedelta(days=1)
    for day, body in ((later, {"order_limit": 0}), (soon, {"delivery_close": "18:00"}), (past, {"order_limit": 5})):
        assert admin_client.put(f"/admin/shop/days/{day}", json=body).status_code == 200
    defaults = admin_client.get("/admin/shop/settings").json()

    assert admin_client.get("/admin/shop/days").json() == [
        {
            "date": str(soon),
            "delivery_open": defaults["delivery_open"],
            "delivery_close": "18:00",
            "order_limit": defaults["default_order_limit"],
        },
        {
            "date": str(later),
            "delivery_open": defaults["delivery_open"],
            "delivery_close": defaults["delivery_close"],
            "order_limit": 0,
        },
    ]


def test_special_day_list_is_for_admins_only(client):
    assert client.get("/admin/shop/days").status_code == 401
