from conftest import product_payload

KEYS = {"id", "slug", "name", "categories", "flowers", "description", "images",
        "sizes", "created_at", "sold_count", "daily_limit"}


def _list(client):
    return client.get("/catalog/products").json()


def test_list_shape_matches_frontend(admin_client, create_product):
    c = admin_client.post("/admin/categories", json={"name": "Sinh nhật"}).json()
    create_product(category_ids=[c["id"]])
    item = _list(admin_client)[0]
    assert set(item) == KEYS
    assert item["sold_count"] == 0 and item["images"] == [] and item["categories"] == ["sinh-nhat"]
    assert item["sizes"][0] == {"id": "nho", "name": "Size Nhỏ", "price": 480000, "note": ""}


def test_newest_first(admin_client, create_product):
    create_product(name="A")
    create_product(name="B")
    assert [p["name"] for p in _list(admin_client)] == ["B", "A"]


def test_hidden_product_not_public(admin_client, create_product):
    p = create_product()
    admin_client.put(f"/admin/products/{p['id']}", json=product_payload(is_active=False))
    assert _list(admin_client) == []
    r = admin_client.get(f"/catalog/products/{p['slug']}")
    assert r.status_code == 404 and r.json()["detail"] == "Không tìm thấy sản phẩm"


def test_hidden_category_dropped_from_product(admin_client, create_product):
    c = admin_client.post("/admin/categories", json={"name": "Sinh nhật"}).json()
    create_product(category_ids=[c["id"]])
    admin_client.patch(f"/admin/categories/{c['id']}", json={"is_hidden": True})
    assert _list(admin_client)[0]["categories"] == []


def test_detail_by_slug_without_login(admin_client, create_product):
    p = create_product()
    admin_client.post("/auth/logout")
    r = admin_client.get(f"/catalog/products/{p['slug']}")
    assert r.status_code == 200 and r.json()["id"] == p["id"]
    assert admin_client.get("/catalog/products/khong-co").status_code == 404
    assert admin_client.get("/catalog/products/a%00b").status_code == 404
