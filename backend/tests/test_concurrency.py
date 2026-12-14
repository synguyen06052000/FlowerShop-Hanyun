"""Chạy trên kết nối thật (không qua transaction của fixture db) rồi tự dọn."""

import threading
import time
from datetime import date

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.catalog import service
from app.catalog.images import LocalImageStorage
from app.catalog.models import Product, ProductDayLimit, ProductImage

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


@pytest.fixture
def committed_product(db_engine):
    with Session(db_engine) as db:
        product = Product(slug="dua-nhau", name="Đua nhau", flowers="Hoa", description="", daily_limit=5)
        db.add(product)
        db.commit()
        product_id = product.id
    yield product_id
    with Session(db_engine) as db:
        db.execute(delete(Product).where(Product.id == product_id))
        db.commit()


def test_parallel_uploads_cannot_exceed_8_images(db_engine, committed_product):
    with Session(db_engine) as db:
        db.add_all([ProductImage(product_id=committed_product, filename=f"cu-{i}.png", position=i)
                    for i in range(1, 8)])
        db.commit()
    both_counted = threading.Barrier(2)

    class SlowStorage(LocalImageStorage):
        def save(self, data, ext):
            try:
                # Không khóa thì cả hai luồng cùng tới đây sau khi đếm được 7 ảnh.
                both_counted.wait(timeout=2)
            except threading.BrokenBarrierError:
                pass
            return super().save(data, ext)

    results = []

    def upload():
        with Session(db_engine) as db:
            try:
                service.add_image(db, committed_product, PNG, SlowStorage())
                results.append("ok")
            except service.Conflict:
                results.append("full")

    threads = [threading.Thread(target=upload) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=20)
    assert sorted(results) == ["full", "ok"]


def test_two_requests_setting_the_same_day_limit(db_engine, committed_product):
    day = date(2099, 2, 14)
    errors = []

    def second():
        with Session(db_engine) as db:
            try:
                service.set_day_limit(db, committed_product, day, 7)
            except Exception as error:
                errors.append(error)

    with Session(db_engine) as first:
        first.add(ProductDayLimit(product_id=committed_product, date=day, limit=3))
        first.flush()  # đã chèn nhưng chưa commit: yêu cầu kia chưa thấy dòng này
        thread = threading.Thread(target=second)
        thread.start()
        time.sleep(1)
        first.commit()
    thread.join(timeout=20)
    assert errors == []
    with Session(db_engine) as db:
        assert db.scalar(select(ProductDayLimit.limit)
                         .where(ProductDayLimit.product_id == committed_product)) == 7
        assert db.scalar(select(func.count()).select_from(ProductDayLimit)
                         .where(ProductDayLimit.product_id == committed_product)) == 1
