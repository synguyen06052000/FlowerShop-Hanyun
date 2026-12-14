import pytest
from conftest import product_payload


@pytest.fixture
def product(create_product):
    return create_product()


def _limit(client, product, d="2099-02-14"):
    body = client.get(f"/catalog/days/{d}/limits").json()
    assert body["date"] == d
    return body["limits"].get(str(product["id"]))


def _url(product, d="2099-02-14"):
    return f"/admin/products/{product['id']}/days/{d}"


def test_default_limit(admin_client, product):
    assert _limit(admin_client, product) == 5


def test_override_one_day(admin_client, product):
    r = admin_client.put(_url(product), json={"limit": 10})
    assert r.status_code == 200 and r.json() == {"date": "2099-02-14", "limit": 10}
    assert _limit(admin_client, product) == 10
    assert _limit(admin_client, product, "2099-02-15") == 5
    admin_client.put(_url(product), json={"limit": 0})
    assert _limit(admin_client, product) == 0


def test_delete_restores_default(admin_client, product):
    admin_client.put(_url(product), json={"limit": 10})
    assert admin_client.delete(_url(product)).status_code == 204
    assert _limit(admin_client, product) == 5
    assert admin_client.delete(_url(product)).status_code == 204


def test_hidden_product_absent(admin_client, product):
    admin_client.put(f"/admin/products/{product['id']}", json=product_payload(is_active=False))
    assert _limit(admin_client, product) is None


def test_list_upcoming_only(admin_client, product):
    admin_client.put(_url(product, "2099-03-08"), json={"limit": 3})
    admin_client.put(_url(product, "2020-01-01"), json={"limit": 1})
    admin_client.put(_url(product), json={"limit": 10})
    assert admin_client.get(f"/admin/products/{product['id']}/days").json() == [
        {"date": "2099-02-14", "limit": 10}, {"date": "2099-03-08", "limit": 3}]


@pytest.mark.parametrize("body", [{"limit": -1}, {"limit": 100_001}, {}])
def test_invalid_limit(admin_client, product, body):
    assert admin_client.put(_url(product), json=body).status_code == 422


def test_unknown_product_and_bad_date(admin_client, product):
    assert admin_client.put("/admin/products/999999/days/2099-02-14", json={"limit": 1}).status_code == 404
    assert admin_client.get("/admin/products/999999/days").status_code == 404
    assert admin_client.put(_url(product, "2099-13-01"), json={"limit": 1}).status_code == 422
    assert admin_client.put("/admin/products/99999999999/days/2099-02-14",
                            json={"limit": 1}).status_code == 422


def test_admin_only(admin_client, product, make_user, login_as):
    login_as(admin_client, make_user())
    assert admin_client.put(_url(product), json={"limit": 1}).status_code == 403
