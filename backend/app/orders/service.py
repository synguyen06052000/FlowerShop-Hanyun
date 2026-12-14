import secrets
import uuid
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.auth.models import User
from app.catalog.models import SIZE_NAMES, Product
from app.catalog.service import Conflict, NotFound, product_limits
from app.core.shop_time import (
    SHOP_TZ,
    has_at_least_24h_before,
    is_within_hours,
    now_vn,
    payment_deadline,
)
from app.orders import capacity
from app.orders.models import PENDING, Order, OrderLine, OrderStatusHistory
from app.orders.pricing import order_totals
from app.orders.schemas import (
    DeliveryOut,
    LineOut,
    OrderOut,
    OrdererOut,
    PlaceOrderIn,
    TotalsOut,
)
from app.shop.schemas import BankOut
from app.shop.service import get_effective_day, get_settings_row

CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
MAX_DAYS_AHEAD = 365
NOT_FOUND = "Không tìm thấy đơn hàng"


def _new_code(now: datetime) -> str:
    suffix = "".join(secrets.choice(CODE_ALPHABET) for _ in range(4))
    return f"HY{now:%y%m%d}{suffix}"


def _order_lines(db: Session, data: PlaceOrderIn) -> list[OrderLine]:
    wanted: dict[tuple[int, str], int] = {}
    for item in data.items:
        key = (item.product_id, item.size)
        wanted[key] = wanted.get(key, 0) + item.qty

    query = (
        select(Product)
        .options(selectinload(Product.sizes))
        .where(Product.id.in_([product_id for product_id, _ in wanted]))
    )
    products = {product.id: product for product in db.scalars(query)}

    lines = []
    for (product_id, code), qty in wanted.items():
        product = products.get(product_id)
        if product is None:
            raise Conflict("Sản phẩm không còn bán.")
        size = next((s for s in product.sizes if s.code == code), None)
        if not product.is_active or size is None:
            raise Conflict(f"{product.name} không còn bán.")
        lines.append(OrderLine(
            product_id=product_id,
            size_code=code,
            product_name=product.name,
            size_name=SIZE_NAMES[code],
            unit_price=size.price,
            qty=qty,
        ))
    return lines


def _check_schedule(db: Session, data: PlaceOrderIn, now: datetime) -> None:
    day, at = data.delivery.date, data.delivery.time
    if (day - now.date()).days > MAX_DAYS_AHEAD:
        raise Conflict("Chỉ nhận đặt trước tối đa 1 năm.")
    delivery_at = datetime.combine(day, at, SHOP_TZ)
    hours = get_effective_day(db, day).delivery
    if not is_within_hours(delivery_at, hours):
        raise Conflict(f"Vui lòng chọn giờ nhận trong khung {hours.open:%H:%M} – {hours.close:%H:%M}.")
    if not has_at_least_24h_before(delivery_at, now):
        raise Conflict("Cần đặt trước ít nhất 24 giờ so với giờ nhận.")


def _check_capacity(db: Session, d: date, lines: list[OrderLine], now: datetime) -> None:
    if capacity.order_count(db, d, now) >= get_effective_day(db, d).order_limit:
        raise Conflict("Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác.")

    # Giới hạn của mẫu tính chung mọi kích thước.
    wanted: dict[int, int] = {}
    names: dict[int, str] = {}
    for line in lines:
        wanted[line.product_id] = wanted.get(line.product_id, 0) + line.qty
        names[line.product_id] = line.product_name
    limits, used = product_limits(db, d), capacity.ordered_qty(db, d, now)
    for product_id, qty in wanted.items():
        limit = limits[product_id]
        if limit == 0:
            raise Conflict(f"{names[product_id]} không nhận đặt trong ngày này, vui lòng chọn ngày khác.")
        left = max(limit - used.get(product_id, 0), 0)
        if qty > left:
            raise Conflict(f"{names[product_id]} chỉ còn nhận {left} bó trong ngày này.")


def _build_order(db: Session, data: PlaceOrderIn, user_id: int | None, now: datetime) -> Order:
    settings = get_settings_row(db)
    if not (settings.bank_name and settings.bank_account_number and settings.bank_account_holder):
        raise Conflict("Tiệm chưa cấu hình tài khoản nhận tiền, vui lòng liên hệ tiệm.")
    lines = _order_lines(db, data)
    _check_schedule(db, data, now)

    totals = order_totals([line.unit_price * line.qty for line in lines], settings.shipping_fee)
    if totals.total != data.expected_total:
        raise Conflict("Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng.")
    _check_capacity(db, data.delivery.date, lines, now)

    working = get_effective_day(db, now.date()).working
    delivery, orderer = data.delivery, data.orderer
    return Order(
        code=_new_code(now),
        access_token=secrets.token_urlsafe(32),
        request_id=data.request_id,
        user_id=user_id,
        status=PENDING,
        delivery_date=delivery.date,
        delivery_time=delivery.time,
        recipient_name=delivery.name,
        recipient_phone=delivery.phone,
        address=delivery.address,
        card_message=delivery.card,
        orderer_name=orderer.name,
        orderer_phone=orderer.phone,
        orderer_email=orderer.email,
        note=orderer.note,
        pay_mode=data.pay_mode,
        placed_at=now,
        payment_deadline=payment_deadline(now, working),
        lines=lines,
        history=[OrderStatusHistory(
            old_status=None, new_status=PENDING, changed_at=now, actor="khach", actor_id=user_id,
        )],
        **totals._asdict(),
    )


def _by_request_id(db: Session, request_id: uuid.UUID) -> Order | None:
    return db.scalar(select(Order).where(Order.request_id == request_id))


def place_order(db: Session, data: PlaceOrderIn, user: User | None) -> tuple[Order, bool]:
    """Trả (đơn, vừa tạo)."""
    user_id = user.id if user else None
    # Lặp lại khi trùng mã đơn hoặc hai lần gửi cùng request_id chạy song song.
    for _ in range(3):
        existing = _by_request_id(db, data.request_id)
        if existing is None:
            capacity.lock_day(db, data.delivery.date)
            # Lần gửi trước có thể vừa xong trong lúc chờ khóa.
            existing = _by_request_id(db, data.request_id)
        if existing is not None:
            return existing, False
        # "Bây giờ" lấy sau khi có khóa để hạn thanh toán và số chỗ khớp nhau.
        order = _build_order(db, data, user_id, now_vn())
        db.add(order)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
        else:
            return order, True
    raise Conflict("Không đặt được đơn, vui lòng thử lại.")


def get_by_token(db: Session, token: str) -> Order:
    order = None
    if "\x00" not in token:
        order = db.scalar(select(Order).where(Order.access_token == token))
    if order is None:
        raise NotFound(NOT_FOUND)
    return order


def order_fields(db: Session, order: Order) -> dict:
    settings = get_settings_row(db)
    return {
        "code": order.code,
        "token": order.access_token,
        "status": order.status,
        "placed_at": order.placed_at.astimezone(SHOP_TZ),
        "payment_deadline": order.payment_deadline.astimezone(SHOP_TZ),
        "delivery": DeliveryOut(
            date=order.delivery_date,
            time=order.delivery_time,
            name=order.recipient_name,
            phone=order.recipient_phone,
            address=order.address,
            card=order.card_message,
        ),
        "orderer": OrdererOut(
            name=order.orderer_name,
            phone=order.orderer_phone,
            email=order.orderer_email,
            note=order.note,
        ),
        "lines": [LineOut.model_validate(line) for line in order.lines],
        "totals": TotalsOut(
            items_total=order.items_total,
            shipping_fee=order.shipping_fee,
            total=order.total,
            deposit_amount=order.deposit_amount,
        ),
        "pay_mode": order.pay_mode,
        "pay_now": order.total if order.pay_mode == "full" else order.deposit_amount,
        "bank": BankOut(
            name=settings.bank_name,
            account_number=settings.bank_account_number,
            account_holder=settings.bank_account_holder,
        ),
    }


def order_out(db: Session, order: Order) -> OrderOut:
    return OrderOut(**order_fields(db, order))
