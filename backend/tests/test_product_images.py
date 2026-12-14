import pytest
from conftest import product_payload

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32
JPG = b"\xff\xd8\xff" + b"0" * 32
WEBP = b"RIFF\x00\x00\x00\x00WEBP" + b"0" * 32
MB5 = 5 * 1024 * 1024


@pytest.fixture
def product(create_product):
    return create_product()


def _upload(client, product, data=PNG, name="a.png", content_type="image/png"):
    return client.post(f"/admin/products/{product['id']}/images",
                       files={"file": (name, data, content_type)})


def _files(media_dir):
    return [p for p in media_dir.rglob("*") if p.is_file()]


def _public_urls(client):
    return client.get("/catalog/products").json()[0]["images"]


def test_upload_and_serve(admin_client, product, media_dir):
    r = _upload(admin_client, product)
    assert r.status_code == 201, r.text
    url = r.json()["url"]
    assert url.startswith("http://localhost:8000/media/products/") and url.endswith(".png")
    served = admin_client.get(url.removeprefix("http://localhost:8000"))
    assert served.status_code == 200 and served.content == PNG
    assert _public_urls(admin_client) == [url]
    admin = admin_client.get(f"/admin/products/{product['id']}").json()
    assert admin["images"] == [r.json()]


@pytest.mark.parametrize("data,ext", [(JPG, ".jpg"), (WEBP, ".webp")])
def test_accepts_jpg_and_webp(admin_client, product, data, ext):
    assert _upload(admin_client, product, data).json()["url"].endswith(ext)


def test_rejects_non_image_named_jpg(admin_client, product, media_dir):
    r = _upload(admin_client, product, b"<html>", "a.jpg", "image/jpeg")
    assert r.status_code == 422 and r.json()["detail"] == "Chỉ nhận ảnh JPG, PNG hoặc WebP"
    assert _files(media_dir) == []


def test_size_limit(admin_client, product, media_dir):
    r = _upload(admin_client, product, PNG + b"0" * (MB5 - len(PNG) + 1))
    assert r.status_code == 413 and r.json()["detail"] == "Ảnh tối đa 5 MB"
    assert _files(media_dir) == []
    assert _upload(admin_client, product, PNG + b"0" * (MB5 - len(PNG))).status_code == 201


def test_client_filename_ignored(admin_client, product, media_dir):
    assert _upload(admin_client, product, name="../../x.png").status_code == 201
    [saved] = _files(media_dir)
    assert saved.parent == media_dir / "products" and saved.name != "x.png"


def test_max_8_images(admin_client, product, media_dir):
    for _ in range(8):
        assert _upload(admin_client, product).status_code == 201
    r = _upload(admin_client, product)
    assert r.status_code == 409 and r.json()["detail"] == "Mỗi mẫu tối đa 8 ảnh"
    assert len(_files(media_dir)) == 8


def test_reorder(admin_client, product):
    a, b, c = (_upload(admin_client, product).json() for _ in range(3))
    url = f"/admin/products/{product['id']}/images/order"
    r = admin_client.put(url, json={"image_ids": [c["id"], a["id"], b["id"]]})
    assert r.status_code == 200 and r.json() == [c, a, b]
    assert _public_urls(admin_client) == [c["url"], a["url"], b["url"]]
    for bad in ([a["id"], b["id"]], [a["id"], b["id"], c["id"], 999999], [a["id"], a["id"], b["id"]]):
        assert admin_client.put(url, json={"image_ids": bad}).status_code == 422


def test_delete_removes_file(admin_client, product, create_product, media_dir):
    image = _upload(admin_client, product).json()
    other = create_product(name="Khác")
    assert admin_client.delete(f"/admin/products/{other['id']}/images/{image['id']}").status_code == 404
    assert len(_files(media_dir)) == 1
    url = f"/admin/products/{product['id']}/images/{image['id']}"
    assert admin_client.delete(url).status_code == 204
    assert _files(media_dir) == []
    assert admin_client.get(f"/admin/products/{product['id']}").json()["images"] == []


def test_update_product_keeps_images(admin_client, product):
    image = _upload(admin_client, product).json()
    r = admin_client.put(f"/admin/products/{product['id']}", json=product_payload(name="Mới"))
    assert r.json()["images"] == [image]


def test_admin_only(admin_client, product, make_user, login_as, media_dir):
    login_as(admin_client, make_user())
    assert _upload(admin_client, product).status_code == 403
    assert _files(media_dir) == []


def test_failed_db_write_removes_saved_file(admin_client, product, db, monkeypatch, media_dir):
    def broken_commit():
        raise RuntimeError("DB hỏng")

    monkeypatch.setattr(db, "commit", broken_commit)
    with pytest.raises(RuntimeError):
        _upload(admin_client, product)
    assert _files(media_dir) == []


def test_media_serves_only_the_products_folder(admin_client, product, media_dir):
    (media_dir / ".env").write_text("SESSION_SECRET=bi-mat")
    assert admin_client.get("/media/.env").status_code == 404
    assert admin_client.get("/media/products/%2e%2e/.env").status_code == 404
