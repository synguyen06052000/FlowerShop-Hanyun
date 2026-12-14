import pytest
from conftest import product_payload


@pytest.fixture
def setup(admin_client, create_product, make_user, login_as):
    """Tạo 2 sản phẩm bằng admin rồi đăng nhập khách trên cùng client."""
    a, b = create_product(name="A")["id"], create_product(name="B")["id"]
    admin = admin_client.cookies.get("fs_session")
    login_as(admin_client, make_user())
    return admin_client, a, b, admin


def _ids(client):
    return client.get("/favorites").json()["product_ids"]


def test_add_list_remove(setup):
    client, a, b, _ = setup
    assert client.put(f"/favorites/{b}").status_code == 204
    assert client.put(f"/favorites/{a}").status_code == 204
    assert client.put(f"/favorites/{a}").status_code == 204
    assert _ids(client) == [b, a]
    assert client.delete(f"/favorites/{b}").status_code == 204
    assert client.delete(f"/favorites/{b}").status_code == 204
    assert _ids(client) == [a]


def test_favorites_are_per_user(setup, make_user, login_as):
    client, a, _, _ = setup
    client.put(f"/favorites/{a}")
    login_as(client, make_user(email="binh@mail.com"))
    assert _ids(client) == []


def test_merge_skips_junk_and_is_idempotent(setup):
    client, a, b, _ = setup
    sent = [str(a), str(a), "bo-hong-cu", "99999999999", "²", 0, -1, 999999, b]
    r = client.post("/favorites/merge", json={"product_ids": sent})
    assert r.status_code == 200, r.text
    assert r.json() == {"product_ids": [a, b]}
    assert client.post("/favorites/merge", json={"product_ids": sent}).json() == {"product_ids": [a, b]}


def test_merge_keeps_existing(setup):
    client, a, b, _ = setup
    client.put(f"/favorites/{b}")
    assert client.post("/favorites/merge", json={"product_ids": [a, b]}).json() == {"product_ids": [b, a]}


def test_merge_too_many(setup):
    client = setup[0]
    assert client.post("/favorites/merge", json={"product_ids": [1] * 501}).status_code == 422


def test_hidden_product(setup):
    client, a, _, admin = setup
    customer = client.cookies.get("fs_session")
    client.put(f"/favorites/{a}")

    def set_active(value):
        client.cookies.set("fs_session", admin)
        r = client.put(f"/admin/products/{a}", json=product_payload(name="A", is_active=value))
        assert r.status_code == 200
        client.cookies.set("fs_session", customer)

    client.cookies.clear()
    set_active(False)
    assert _ids(client) == []
    r = client.put(f"/favorites/{a}")
    assert r.status_code == 404 and r.json()["detail"] == "Không tìm thấy sản phẩm"
    set_active(True)
    assert _ids(client) == [a]


@pytest.mark.parametrize("method,url", [
    ("get", "/favorites"), ("put", "/favorites/1"),
    ("delete", "/favorites/1"), ("post", "/favorites/merge"),
])
def test_requires_login(client, method, url):
    kwargs = {"json": {"product_ids": []}} if method == "post" else {}
    assert getattr(client, method)(url, **kwargs).status_code == 401
