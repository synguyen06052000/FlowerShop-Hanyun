import pytest

DEFAULTS = {
    "delivery_open": "07:00", "delivery_close": "21:00",
    "working_open": "07:00", "working_close": "21:00", "default_order_limit": 20,
    "shipping_fee": 30000, "bank_name": "", "bank_account_number": "", "bank_account_holder": "",
}
DAY = "/admin/shop/days/2099-02-14"


def day(client, d="2099-02-14"):
    return client.get(f"/shop/days/{d}").json()


def test_defaults_from_seed(client):
    assert day(client) == {
        "date": "2099-02-14", "delivery_open": "07:00", "delivery_close": "21:00", "order_limit": 20}


def test_admin_reads_and_updates_settings(admin_client):
    assert admin_client.get("/admin/shop/settings").json() == DEFAULTS
    new = {**DEFAULTS, "delivery_close": "22:30", "default_order_limit": 5}
    assert admin_client.put("/admin/shop/settings", json=new).json() == new
    assert day(admin_client)["delivery_close"] == "22:30" and day(admin_client)["order_limit"] == 5


def test_override_one_day_only(admin_client):
    r = admin_client.put(DAY, json={"order_limit": 60, "delivery_close": "23:00"})
    assert r.status_code == 200 and r.json()["order_limit"] == 60
    assert day(admin_client)["order_limit"] == 60 and day(admin_client)["delivery_close"] == "23:00"
    assert day(admin_client, "2099-02-15")["order_limit"] == 20


def test_put_replaces_whole_override(admin_client):
    admin_client.put(DAY, json={"order_limit": 60, "delivery_close": "23:00"})
    admin_client.put(DAY, json={"order_limit": 0})
    assert day(admin_client)["order_limit"] == 0 and day(admin_client)["delivery_close"] == "21:00"


def test_delete_override_restores_default(admin_client):
    admin_client.put(DAY, json={"order_limit": 60})
    assert admin_client.delete(DAY).status_code == 204
    assert day(admin_client)["order_limit"] == 20
    assert admin_client.delete(DAY).status_code == 204


@pytest.mark.parametrize("change", [
    {"delivery_open": "21:00", "delivery_close": "07:00"},
    {"working_open": "09:00", "working_close": "09:00"},
    {"default_order_limit": -1},
    {"delivery_open": "07:00+07:00"},
    {"shipping_fee": -1},
    {"shipping_fee": 10_000_001},
    {"bank_name": "a\x00"},
])
def test_invalid_settings_rejected_and_not_saved(admin_client, change):
    assert admin_client.put("/admin/shop/settings", json={**DEFAULTS, **change}).status_code == 422
    assert admin_client.get("/admin/shop/settings").json() == DEFAULTS


@pytest.mark.parametrize("body", [
    {"delivery_close": "06:00"},
    {"delivery_open": "22:00"},
    {"order_limit": -1},
    {"order_limt": 5},
])
def test_invalid_override_rejected_and_not_saved(admin_client, body):
    assert admin_client.put(DAY, json=body).status_code == 422
    assert day(admin_client)["delivery_close"] == "21:00" and day(admin_client)["order_limit"] == 20


def test_settings_change_must_not_break_upcoming_override(admin_client):
    admin_client.put(DAY, json={"delivery_close": "10:00"})
    r = admin_client.put("/admin/shop/settings", json={**DEFAULTS, "delivery_open": "12:00"})
    assert r.status_code == 422 and "2099-02-14" in r.json()["detail"]
    assert day(admin_client)["delivery_open"] == "07:00"


def test_past_override_does_not_block_settings_change(admin_client):
    admin_client.put("/admin/shop/days/2020-02-14", json={"delivery_close": "10:00"})
    r = admin_client.put("/admin/shop/settings", json={**DEFAULTS, "delivery_open": "12:00"})
    assert r.status_code == 200


def test_settings_require_admin(client, make_user, login_as):
    assert client.put(DAY, json={"order_limit": 1}).status_code == 401
    login_as(client, make_user())
    assert client.get("/admin/shop/settings").status_code == 403


@pytest.mark.parametrize("field", ["shipping_fee", "bank_name", "bank_account_number", "bank_account_holder"])
def test_settings_require_every_field(admin_client, field):
    body = {k: v for k, v in DEFAULTS.items() if k != field}
    assert admin_client.put("/admin/shop/settings", json=body).status_code == 422
