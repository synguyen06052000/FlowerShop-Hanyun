from test_shop_settings import DEFAULTS


def test_public_config_defaults(client):
    assert client.get("/shop/config").json() == {
        "delivery_open": "07:00", "delivery_close": "21:00",
        "working_open": "07:00", "working_close": "21:00", "shipping_fee": 30000,
        "bank": {"name": "", "account_number": "", "account_holder": ""},
    }


def test_admin_changes_fee_and_bank(admin_client):
    new = {**DEFAULTS, "shipping_fee": 45000, "bank_name": "VCB",
           "bank_account_number": "0123456789", "bank_account_holder": "TIEM HOA"}
    assert admin_client.put("/admin/shop/settings", json=new).status_code == 200
    body = admin_client.get("/shop/config").json()
    assert body["shipping_fee"] == 45000
    assert body["bank"] == {"name": "VCB", "account_number": "0123456789", "account_holder": "TIEM HOA"}
