import pytest

BODY = {"label": "Nhà mẹ", "name": "Lê Thu", "phone": "0912 345 678", "address": "42 Lý Tự Trọng, Q.1"}


@pytest.fixture
def me(client, make_user, login_as):
    user = make_user(email="an@mail.com")
    login_as(client, user)
    return user


def test_add_normalizes_the_phone_and_lists_newest_first(client, me):
    r = client.post("/me/recipients", json=BODY)
    assert r.status_code == 201, r.text
    first = r.json()
    assert (first["name"], first["phone"], first["label"]) == ("Lê Thu", "0912345678", "Nhà mẹ")
    second = client.post("/me/recipients", json={**BODY, "name": "Hà My", "label": ""}).json()
    assert [item["id"] for item in client.get("/me/recipients").json()] == [second["id"], first["id"]]


def test_update_replaces_every_field(client, me):
    created = client.post("/me/recipients", json=BODY).json()
    change = {"label": "", "name": "Minh Anh", "phone": "0987654321", "address": "7 Nguyễn Huệ"}
    r = client.put(f"/me/recipients/{created['id']}", json=change)
    assert r.status_code == 200, r.text
    assert r.json() == {"id": created["id"], **change}
    assert client.get("/me/recipients").json() == [r.json()]


def test_delete(client, me):
    created = client.post("/me/recipients", json=BODY).json()
    assert client.delete(f"/me/recipients/{created['id']}").status_code == 204
    assert client.get("/me/recipients").json() == []
    assert client.delete(f"/me/recipients/{created['id']}").status_code == 404


def test_limit_of_20_entries(client, me):
    for _ in range(20):
        assert client.post("/me/recipients", json=BODY).status_code == 201
    r = client.post("/me/recipients", json=BODY)
    assert (r.status_code, r.json()["detail"]) == (409, "Sổ người nhận đã đủ 20 mục")
    assert len(client.get("/me/recipients").json()) == 20


def test_other_peoples_entries_are_not_found(client, me, make_user, login_as):
    mine = client.post("/me/recipients", json=BODY).json()
    client.cookies.clear()
    login_as(client, make_user(email="binh@mail.com"))
    assert client.get("/me/recipients").json() == []
    assert client.put(f"/me/recipients/{mine['id']}", json=BODY).status_code == 404
    assert client.delete(f"/me/recipients/{mine['id']}").status_code == 404
    client.cookies.clear()
    login_as(client, me)
    assert len(client.get("/me/recipients").json()) == 1


def test_needs_a_signed_in_customer(client):
    assert client.get("/me/recipients").status_code == 401
    assert client.post("/me/recipients", json=BODY).status_code == 401


@pytest.mark.parametrize("change", [
    {"name": "  "}, {"name": ""}, {"phone": "123"}, {"phone": ""}, {"address": ""}, {"label": "x" * 41},
    {"extra": 1},
])
def test_invalid_entries_are_refused(client, me, change):
    assert client.post("/me/recipients", json={**BODY, **change}).status_code == 422
    assert client.get("/me/recipients").json() == []
