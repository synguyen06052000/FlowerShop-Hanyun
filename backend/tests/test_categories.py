import pytest

from app.catalog.slug import slugify


def _create(client, name):
    r = client.post("/admin/categories", json={"name": name})
    assert r.status_code == 201, r.text
    return r.json()


def test_slugify():
    assert slugify("Hoa Đám Cưới 20/10") == "hoa-dam-cuoi-20-10"
    assert slugify("!!!") == "muc"
    assert len(slugify("a" * 300)) == 100


def test_create_and_list_public(admin_client):
    created = _create(admin_client, "  Sinh nhật ")
    assert created["name"] == "Sinh nhật" and created["slug"] == "sinh-nhat"
    assert admin_client.get("/catalog/categories").json() == [
        {"slug": "sinh-nhat", "name": "Sinh nhật"}]


def test_duplicate_name_case_insensitive(admin_client):
    _create(admin_client, "Sinh nhật")
    r = admin_client.post("/admin/categories", json={"name": "sinh NHẬT"})
    assert r.status_code == 409 and r.json()["detail"] == "Tên danh mục đã tồn tại"


def test_colliding_slug_gets_suffix(admin_client):
    assert _create(admin_client, "Hoa 8/3")["slug"] == "hoa-8-3"
    assert _create(admin_client, "Hoa 8-3")["slug"] == "hoa-8-3-2"


def test_rename_keeps_slug(admin_client):
    c = _create(admin_client, "Kỷ niệm")
    r = admin_client.patch(f"/admin/categories/{c['id']}", json={"name": "Ngày kỷ niệm"})
    assert r.json()["name"] == "Ngày kỷ niệm" and r.json()["slug"] == "ky-niem"
    # Đổi hoa thường tên của chính nó không bị coi là trùng.
    r = admin_client.patch(f"/admin/categories/{c['id']}", json={"name": "Ngày Kỷ Niệm"})
    assert r.status_code == 200


def test_rename_to_existing_name_rejected(admin_client):
    _create(admin_client, "Cảm ơn")
    c = _create(admin_client, "Tốt nghiệp")
    assert admin_client.patch(f"/admin/categories/{c['id']}", json={"name": "cảm ơn"}).status_code == 409


def test_hidden_category_not_public(admin_client):
    c = _create(admin_client, "Cao cấp")
    assert admin_client.patch(f"/admin/categories/{c['id']}", json={"is_hidden": True}).status_code == 200
    assert admin_client.get("/catalog/categories").json() == []
    assert admin_client.get("/admin/categories").json()[0]["is_hidden"] is True


def test_delete_empty_category(admin_client):
    c = _create(admin_client, "Cao cấp")
    assert admin_client.delete(f"/admin/categories/{c['id']}").status_code == 204
    assert admin_client.get("/admin/categories").json() == []
    assert admin_client.delete(f"/admin/categories/{c['id']}").status_code == 404


@pytest.mark.parametrize("name", ["", "   ", "a\x00b", "a" * 81])
def test_invalid_name(admin_client, name):
    assert admin_client.post("/admin/categories", json={"name": name}).status_code == 422


def test_admin_only(client, make_user, login_as):
    assert client.post("/admin/categories", json={"name": "x"}).status_code == 401
    login_as(client, make_user())
    assert client.get("/admin/categories").status_code == 403


def test_category_with_products_cannot_be_deleted(admin_client, create_product):
    c = _create(admin_client, "Sinh nhật")
    create_product(category_ids=[c["id"]])
    r = admin_client.delete(f"/admin/categories/{c['id']}")
    assert r.status_code == 409 and r.json()["detail"] == "Danh mục còn sản phẩm, chỉ có thể ẩn"
    assert admin_client.patch(f"/admin/categories/{c['id']}", json={"is_hidden": True}).status_code == 200
