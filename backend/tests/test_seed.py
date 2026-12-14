import io
import sys
from pathlib import Path

from app.catalog.images import LocalImageStorage
from app.cli import main
from app.seed import seed_sample

IMAGES = Path(__file__).resolve().parents[2] / "frontend" / "public" / "images"
SLUGS = ["sinh-nhat", "ky-niem", "tot-nghiep", "cam-on", "cao-cap"]
NAMES = [
    "Bó Hồng Pastel Ban Mai", "Bó Tulip Phấn Hà Lan", "Bó Cẩm Tú Cầu Sương Mai",
    "Bó Mẫu Đơn Nàng Thơ", "Bó Hồng Kem Bình Minh", "Bó Mẫu Đơn & Hồng Ecuador",
]


def test_seed_creates_the_sample_shop_once(client, db):
    assert seed_sample(db, LocalImageStorage(), IMAGES) == 6
    assert seed_sample(db, LocalImageStorage(), IMAGES) == 0

    assert [c["slug"] for c in client.get("/catalog/categories").json()] == SLUGS
    products = client.get("/catalog/products").json()
    assert [p["name"] for p in products] == NAMES
    assert all(len(p["sizes"]) == 3 for p in products)
    assert [len(p["images"]) for p in products] == [3, 1, 1, 1, 1, 2]
    assert [p["daily_limit"] for p in products] == [5, 5, 5, 5, 5, 2]
    assert client.get(products[0]["images"][0].removeprefix("http://localhost:8000")).status_code == 200


def test_cli_prints_vietnamese_on_a_cp1252_output(monkeypatch):
    # Windows: chuyển hướng đầu ra ra file hoặc pipe thì dùng cp1252.
    buffer = io.BytesIO()
    output = io.TextIOWrapper(buffer, encoding="cp1252")
    monkeypatch.setattr(sys, "stdout", output)
    monkeypatch.setattr("app.cli.seed_sample", lambda db, storage: 0)
    main(["seed-sample"])
    output.flush()
    assert "Đã nạp 0 mẫu hoa mới" in buffer.getvalue().decode("utf-8")
