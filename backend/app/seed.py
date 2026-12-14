"""Dữ liệu mẫu để xem thử trang khách; chạy lại không tạo trùng."""

from pathlib import Path
from typing import NamedTuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.catalog import service
from app.catalog.images import LocalImageStorage
from app.catalog.models import Product
from app.catalog.schemas import ProductIn

IMAGES_DIR = Path(__file__).resolve().parents[2] / "frontend" / "public" / "images"

CATEGORIES = ["Sinh nhật", "Kỷ niệm", "Tốt nghiệp", "Cảm ơn", "Cao cấp"]

SIZE_NOTES = {
    "nho": "15 cành • Cao ~40cm",
    "vua": "25 cành • Cao ~50cm",
    "lon": "38 cành • Cao ~62cm",
}


class Sample(NamedTuple):
    name: str
    categories: list[str]
    flowers: str
    description: str
    images: list[str]
    prices: tuple[int, int, int]
    daily_limit: int


# Thứ tự hiển thị trên trang khách (mới nhất trước).
SAMPLES = [
    Sample(
        "Bó Hồng Pastel Ban Mai",
        ["Sinh nhật", "Kỷ niệm"],
        "Hoa hồng Ecuador phấn, Mao lương trắng kem, Lá khuynh diệp bạc",
        "Phối hợp hoa hồng Ecuador tông phấn dịu, mao lương trắng kem và lá khuynh diệp bạc, gói giấy lụa mịn tông trắng ấm kèm nơ ruy băng lụa.",
        ["bouquet_rose_sunrise", "bouquet_detail_closeup", "hero_pastel_peony"],
        (480_000, 650_000, 920_000),
        5,
    ),
    Sample(
        "Bó Tulip Phấn Hà Lan",
        ["Kỷ niệm", "Cảm ơn"],
        "Tulip phấn Hà Lan, Lá khuynh diệp",
        "Tulip tông phấn nhập Hà Lan, bó dáng tự nhiên với giấy kraft kem và nơ lụa.",
        ["bouquet_tulip_blush"],
        (520_000, 720_000, 980_000),
        5,
    ),
    Sample(
        "Bó Cẩm Tú Cầu Sương Mai",
        ["Tốt nghiệp", "Sinh nhật"],
        "Cẩm tú cầu xanh lam, Hoa baby trắng",
        "Cẩm tú cầu xanh sương điểm hoa baby trắng, hợp dịp tốt nghiệp và sinh nhật.",
        ["bouquet_hydrangea_mist"],
        (590_000, 720_000, 890_000),
        5,
    ),
    Sample(
        "Bó Mẫu Đơn Nàng Thơ",
        ["Kỷ niệm", "Cao cấp"],
        "Mẫu đơn hồng phấn, Hoa hồng kem",
        "Mẫu đơn nở bung phối hồng kem, gói nhiều lớp giấy lụa cho dịp kỷ niệm.",
        ["hero_pastel_peony"],
        (890_000, 1_150_000, 1_490_000),
        5,
    ),
    Sample(
        "Bó Hồng Kem Bình Minh",
        ["Sinh nhật", "Cảm ơn"],
        "Hoa hồng kem, Mao lương, Lá bạc",
        "Hồng kem ấm áp phối mao lương, một lời cảm ơn nhẹ nhàng.",
        ["bouquet_detail_closeup"],
        (680_000, 850_000, 1_100_000),
        5,
    ),
    Sample(
        "Bó Mẫu Đơn & Hồng Ecuador",
        ["Cao cấp", "Kỷ niệm"],
        "Mẫu đơn, Hoa hồng Ecuador",
        "Dòng cao cấp với mẫu đơn và hồng Ecuador bông lớn, số lượng nhận mỗi ngày có hạn.",
        ["hero_pastel_peony", "bouquet_rose_sunrise"],
        (1_250_000, 1_650_000, 2_150_000),
        2,
    ),
]


def seed_sample(db: Session, storage: LocalImageStorage, images_dir: Path = IMAGES_DIR) -> int:
    """Trả số sản phẩm mới tạo."""
    existing = {c.name: c.id for c in service.list_categories(db, include_hidden=True)}
    for name in CATEGORIES:
        if name not in existing:
            existing[name] = service.create_category(db, name).id

    created = 0
    # Tạo ngược để mẫu đầu danh sách là mẫu mới nhất.
    for sample in reversed(SAMPLES):
        if db.scalar(select(Product.id).where(Product.name == sample.name).limit(1)):
            continue
        product = service.create_product(db, ProductIn(
            name=sample.name,
            flowers=sample.flowers,
            description=sample.description,
            category_ids=[existing[name] for name in sample.categories],
            sizes=[
                {"id": code, "price": price, "note": note}
                for (code, note), price in zip(SIZE_NOTES.items(), sample.prices)
            ],
            daily_limit=sample.daily_limit,
        ))
        for image in sample.images:
            data = (images_dir / f"{image}.jpg").read_bytes()
            service.add_image(db, product.id, data, storage)
        created += 1
    return created
