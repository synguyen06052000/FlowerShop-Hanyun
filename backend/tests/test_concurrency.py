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


def test_parallel_payments_cannot_collect_more_than_the_total(db_engine, monkeypatch):
    from datetime import datetime, time, timezone
    from uuid import uuid4

    from app.orders.models import Order
    from app.payments.models import Payment
    from app.payments.schemas import PaymentIn
    from app.payments import service as payments_service
    from app.payments.service import record_payment

    with Session(db_engine) as db:
        order = Order(
            code="CONCUR0001", access_token="c" * 43, request_id=uuid4(), status="cho_xac_nhan",
            delivery_date=date(2099, 3, 1), delivery_time=time(9, 0), recipient_name="A",
            recipient_phone="0912345678", address="x", card_message="", orderer_name="B",
            orderer_phone="0908112233", orderer_email="b@x.vn", note="", pay_mode="deposit",
            items_total=650000, shipping_fee=30000, total=680000, deposit_amount=204000,
            placed_at=datetime(2099, 2, 28, tzinfo=timezone.utc),
            payment_deadline=datetime(2099, 12, 31, tzinfo=timezone.utc),
        )
        db.add(order)
        db.commit()
        order_id = order.id
    both_read = threading.Barrier(2)
    real_net = payments_service._net

    def slow_net(order):
        net = real_net(order)
        try:
            # Không khóa thì cả hai luồng cùng tới đây với net = 0 trước khi bên nào ghi.
            both_read.wait(timeout=2)
        except threading.BrokenBarrierError:
            pass
        return net

    monkeypatch.setattr(payments_service, "_net", slow_net)
    results = []

    def pay():
        with Session(db_engine) as db:
            try:
                data = PaymentIn(request_id=uuid4(), kind="thu", amount=400000, method="tien_mat")
                record_payment(db, order_id, data, actor_id=None)
                results.append("ok")
            except service.Conflict:
                results.append("rejected")

    try:
        threads = [threading.Thread(target=pay) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=20)
        with Session(db_engine) as db:
            collected = db.scalar(select(func.sum(Payment.amount)).where(Payment.order_id == order_id))
        assert sorted(results) == ["ok", "rejected"]
        assert collected == 400000
    finally:
        with Session(db_engine) as db:
            db.execute(delete(Order).where(Order.id == order_id))
            db.commit()
