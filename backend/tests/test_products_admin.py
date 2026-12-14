import pytest
from conftest import product_payload

from app.catalog import service


def _sizes(*codes, price=500000):
    return [{"id": code, "price": price, "note": ""} for code in codes]


def test_create_product(create_product):
    p = create_product()
    assert p["slug"] == "bo-hong-pastel" and p["is_active"] is True
    assert [s["id"] for s in p["sizes"]] == ["nho", "vua", "lon"]
    assert p["sizes"][0]["name"] == "Size Nhỏ" and p["description"] == ""


def test_sizes_returned_in_fixed_order(create_product):
    p = create_product(sizes=_sizes("lon", "nho"))
    assert [s["id"] for s in p["sizes"]] == ["nho", "lon"]


def test_single_size_allowed(create_product):
    assert len(create_product(sizes=_sizes("vua"))["sizes"]) == 1


@pytest.mark.parametrize("sizes", [
    [],
    _sizes("nho", "nho"),
    _sizes("xl"),
    _sizes("nho", price=0),
    _sizes("nho", price=1_000_000_001),
])
def test_invalid_sizes(admin_client, sizes):
    assert admin_client.post("/admin/products", json=product_payload(sizes=sizes)).status_code == 422
    assert admin_client.get("/admin/products").json() == []


def test_list_newest_first_and_get(admin_client, create_product):
    a, b = create_product(name="A"), create_product(name="B")
    assert [p["id"] for p in admin_client.get("/admin/products").json()] == [b["id"], a["id"]]
    assert admin_client.get(f"/admin/products/{a['id']}").json()["name"] == "A"
    r = admin_client.get("/admin/products/999999")
    assert r.status_code == 404 and r.json()["detail"] == "Không tìm thấy sản phẩm"


def test_update_keeps_slug_and_same_size_codes(admin_client, create_product):
    p = create_product()
    r = admin_client.put(f"/admin/products/{p['id']}", json=product_payload(
        name="Bó Mới", sizes=_sizes("nho", "vua", "lon", price=700000), is_active=False))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["slug"] == p["slug"] and body["name"] == "Bó Mới" and body["is_active"] is False
    assert [s["price"] for s in body["sizes"]] == [700000] * 3


def test_update_can_drop_and_add_sizes(admin_client, create_product):
    url = f"/admin/products/{create_product()['id']}"
    r = admin_client.put(url, json=product_payload(sizes=_sizes("vua")))
    assert [s["id"] for s in r.json()["sizes"]] == ["vua"]
    r = admin_client.put(url, json=product_payload(sizes=_sizes("lon", "vua", "nho")))
    assert r.status_code == 200 and [s["id"] for s in r.json()["sizes"]] == ["nho", "vua", "lon"]


def test_same_name_and_symbol_only_name(create_product):
    assert create_product()["slug"] == "bo-hong-pastel"
    assert create_product()["slug"] == "bo-hong-pastel-2"
    assert create_product(name="***")["slug"] == "muc"


def test_categories_assigned_and_deduplicated(admin_client, create_product):
    c = admin_client.post("/admin/categories", json={"name": "Sinh nhật"}).json()
    p = create_product(category_ids=[c["id"], c["id"]])
    assert p["category_ids"] == [c["id"]]


def test_unknown_category(admin_client):
    r = admin_client.post("/admin/products", json=product_payload(category_ids=[999]))
    assert r.status_code == 422 and r.json()["detail"] == "Danh mục không tồn tại"
    assert admin_client.get("/admin/products").json() == []


@pytest.mark.parametrize("change", [
    {"daily_limit": 100_001},
    {"daily_limit": -1},
    {"category_ids": [99_999_999_999]},
    {"name": "a\x00"},
    {"name": "   "},
    {"flowers": ""},
])
def test_invalid_fields(admin_client, change):
    assert admin_client.post("/admin/products", json=product_payload(**change)).status_code == 422


def test_huge_path_id(admin_client):
    assert admin_client.get("/admin/products/99999999999").status_code == 422


def test_admin_only(client, make_user, login_as):
    login_as(client, make_user())
    assert client.post("/admin/products", json=product_payload()).status_code == 403


@pytest.mark.parametrize("missing", ["is_active", "description", "note"])
def test_update_requires_every_field(admin_client, create_product, missing):
    p = create_product(is_active=False, description="Giữ nguyên")
    body = product_payload()
    if missing == "note":
        del body["sizes"][0]["note"]
    else:
        del body[missing]
    assert admin_client.put(f"/admin/products/{p['id']}", json=body).status_code == 422
    stored = admin_client.get(f"/admin/products/{p['id']}").json()
    assert stored["is_active"] is False and stored["description"] == "Giữ nguyên"


def test_slug_taken_by_a_concurrent_request_is_retried(admin_client, create_product, monkeypatch):
    create_product()
    real = service.unique_slug
    calls = []

    def stale_first(db, model, base):
        # Lần đầu giả như yêu cầu khác chưa commit: trả slug sắp bị trùng.
        calls.append(base)
        return base if len(calls) == 1 else real(db, model, base)

    monkeypatch.setattr(service, "unique_slug", stale_first)
    assert create_product()["slug"] == "bo-hong-pastel-2"
    calls.clear()
    admin_client.post("/admin/categories", json={"name": "Hoa 8/3"})
    calls.clear()
    r = admin_client.post("/admin/categories", json={"name": "Hoa 8-3"})
    assert r.status_code == 201 and r.json()["slug"] == "hoa-8-3-2"
