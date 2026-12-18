import secrets
import uuid
from datetime import date, datetime

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.auth.models import User
from app.auth.security import normalize_email, normalize_phone
from app.catalog.models import SIZE_NAMES, Product
from app.catalog.service import Conflict, NotFound, product_limits
from app.core.shop_time import (
    SHOP_TZ,
    has_at_least_24h_before,
    is_within_hours,
    now_vn,
    payment_deadline,
)
from app.orders import capacity, search
from app.orders.models import CANCELLED, DONE, PENDING, PROGRESS, Order, OrderLine, OrderStatusHistory
from app.orders.pricing import order_totals
from app.orders.schemas import (
    DeliveryIn,
    DeliveryOut,
    EditOrderIn,
    LineOut,
    OrderOut,
    OrdererOut,
    AdminOrderOut,
    HistoryOut,
    ItemIn,
    PlaceOrderIn,
    TimelineEntry,
    TotalsOut,
)
from app.payments.summary import summary_of, summary_out
from app.shop.schemas import BankOut
from app.shop.service import get_effective_day, get_settings_row

CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
MAX_DAYS_AHEAD = 365
# Cột tiền là số nguyên 32 bit; chừa chỗ cho phí giao.
MAX_ITEMS_TOTAL = 2_000_000_000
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


def _check_schedule(db: Session, delivery: DeliveryIn, now: datetime) -> None:
    day, at = delivery.date, delivery.time
    if (day - now.date()).days > MAX_DAYS_AHEAD:
        raise Conflict("Chỉ nhận đặt trước tối đa 1 năm.")
    delivery_at = datetime.combine(day, at, SHOP_TZ)
    hours = get_effective_day(db, day).delivery
    if not is_within_hours(delivery_at, hours):
        raise Conflict(f"Vui lòng chọn giờ nhận trong khung {hours.open:%H:%M} – {hours.close:%H:%M}.")
    if not has_at_least_24h_before(delivery_at, now):
        raise Conflict("Cần đặt trước ít nhất 24 giờ so với giờ nhận.")


def _check_capacity(
    db: Session, d: date, lines: list[OrderLine], now: datetime, exclude_order_id: int | None = None
) -> None:
    if capacity.order_count(db, d, now, exclude_order_id) >= get_effective_day(db, d).order_limit:
        raise Conflict("Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác.")

    # Giới hạn của mẫu tính chung mọi kích thước.
    wanted: dict[int, int] = {}
    names: dict[int, str] = {}
    for line in lines:
        wanted[line.product_id] = wanted.get(line.product_id, 0) + line.qty
        names[line.product_id] = line.product_name
    limits, used = product_limits(db, d), capacity.ordered_qty(db, d, now, exclude_order_id)
    for product_id, qty in wanted.items():
        limit = limits.get(product_id)
        if limit is None:
            continue  # mẫu đã ẩn: chỉ gặp khi sửa đơn giữ hoặc giảm số bó, không tính giới hạn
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
    _check_schedule(db, data.delivery, now)

    totals = order_totals([line.unit_price * line.qty for line in lines], settings.shipping_fee)
    if totals.items_total > MAX_ITEMS_TOTAL:
        raise Conflict("Đơn hàng có giá trị quá lớn, vui lòng liên hệ tiệm.")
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


def lookup(db: Session, code: str, contact: str) -> Order:
    """Chỉ SĐT hoặc email của người đặt; mọi trường hợp không khớp trả cùng một lỗi."""
    order = db.scalar(select(Order).where(Order.code == code.upper()))
    if order is not None:
        if "@" in contact:
            if normalize_email(contact) == order.orderer_email:
                return order
        else:
            try:
                phone = normalize_phone("".join(contact.split()))
            except ValueError:
                phone = None
            if phone == order.orderer_phone:
                return order
    raise NotFound(NOT_FOUND)


def user_orders(db: Session, user: User) -> list[Order]:
    query = (
        select(Order)
        .options(selectinload(Order.lines), selectinload(Order.history), selectinload(Order.payments))
        .where(Order.user_id == user.id)
        .order_by(Order.placed_at.desc(), Order.id.desc())
    )
    return list(db.scalars(query))


def claim_order(db: Session, user: User, code: str, contact: str) -> Order:
    """Khách chứng minh mình biết đơn (mã đơn + email hoặc SĐT người đặt) rồi gắn đơn vào tài khoản."""
    order = lock_order(db, lookup(db, code, contact))
    if order.user_id is None:
        order.user_id = user.id
        db.commit()
    elif order.user_id != user.id:
        raise NotFound(NOT_FOUND)
    return order


def attach_guest_orders(db: Session, user: User) -> int:
    """Gắn đơn chưa có chủ có cùng email người đặt vào tài khoản. Chỉ tin tài khoản không có mật khẩu
    (đăng nhập Google, email đã xác thực): tài khoản đăng ký thường có thể do người lạ lập trước."""
    if user.password_hash is not None:
        return 0
    result = db.execute(
        update(Order)
        .where(Order.user_id.is_(None), func.lower(Order.orderer_email) == user.email.lower())
        .values(user_id=user.id)
    )
    db.commit()
    return result.rowcount


def _is_final(order: Order, now: datetime) -> bool:
    """Đã hủy, đã hoàn thành, hoặc chờ xác nhận quá hạn (bộ quét chưa kịp ghi)."""
    expired = order.status == PENDING and order.payment_deadline <= now
    return expired or order.status in (DONE, CANCELLED)


def _delivery_at(order: Order) -> datetime:
    return datetime.combine(order.delivery_date, order.delivery_time, SHOP_TZ)


def can_cancel(order: Order, now: datetime) -> bool:
    return not _is_final(order, now) and has_at_least_24h_before(_delivery_at(order), now)


def record_status(order: Order, status: str, now: datetime, actor: str, actor_id: int | None) -> None:
    order.history.append(OrderStatusHistory(
        old_status=order.status, new_status=status, changed_at=now, actor=actor, actor_id=actor_id,
    ))
    order.status = status


def lock_order(db: Session, order: Order) -> Order:
    """Khóa ngày giao rồi đọc lại đơn để không đổi trạng thái trên dữ liệu cũ."""
    capacity.lock_day(db, order.delivery_date)
    return db.scalars(
        select(Order)
        .where(Order.id == order.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).one()


def cancel_by_customer(db: Session, token: str, user: User | None) -> Order:
    order = lock_order(db, get_by_token(db, token))
    now = now_vn()
    if _is_final(order, now):
        raise Conflict("Đơn này không hủy được nữa.")
    if not has_at_least_24h_before(_delivery_at(order), now):
        raise Conflict("Đã quá hạn hủy đơn (trước giờ giao ít nhất 24 giờ).")
    record_status(order, CANCELLED, now, "khach", user.id if user else None)
    db.commit()
    return order


def _edited_lines(db: Session, order: Order, items: list[ItemIn]) -> list[OrderLine]:
    """Dòng đã có giữ tên và giá lúc đặt, giữ hay giảm số lượng thì mẫu ẩn cũng được.
    Dòng mới hoặc tăng số lượng cần mẫu và kích thước còn bán."""
    wanted: dict[tuple[int, str], int] = {}
    for item in items:
        key = (item.product_id, item.size)
        wanted[key] = wanted.get(key, 0) + item.qty
    existing = {(line.product_id, line.size_code): line for line in order.lines}
    query = (
        select(Product)
        .options(selectinload(Product.sizes))
        .where(Product.id.in_([product_id for product_id, _ in wanted]))
    )
    products = {product.id: product for product in db.scalars(query)}

    lines = []
    for (product_id, code), qty in wanted.items():
        old = existing.get((product_id, code))
        product = products.get(product_id)
        size = next((s for s in product.sizes if s.code == code), None) if product else None
        sellable = product is not None and product.is_active and size is not None
        if old is not None:
            if qty > old.qty and not sellable:
                raise Conflict(f"{old.product_name} không còn bán.")
            lines.append(OrderLine(
                product_id=product_id, size_code=code, product_name=old.product_name,
                size_name=old.size_name, unit_price=old.unit_price, qty=qty,
            ))
            continue
        if product is None:
            raise Conflict("Sản phẩm không còn bán.")
        if not sellable:
            raise Conflict(f"{product.name} không còn bán.")
        lines.append(OrderLine(
            product_id=product_id, size_code=code, product_name=product.name,
            size_name=SIZE_NAMES[code], unit_price=size.price, qty=qty,
        ))
    return lines


def edit_order(db: Session, token: str, data: EditOrderIn) -> Order:
    order = get_by_token(db, token)
    # Khóa cả ngày cũ và ngày mới, ngày nhỏ trước, để hai yêu cầu chéo nhau không khóa chết nhau.
    for day in sorted({order.delivery_date, data.delivery.date}):
        capacity.lock_day(db, day)
    order = lock_order(db, order)
    now = now_vn()
    if _is_final(order, now):
        raise Conflict("Đơn này không sửa được nữa.")
    if not has_at_least_24h_before(_delivery_at(order), now):
        raise Conflict("Đã quá hạn sửa đơn (trước giờ giao ít nhất 24 giờ).")
    _check_schedule(db, data.delivery, now)

    lines = _edited_lines(db, order, data.items)
    totals = order_totals([line.unit_price * line.qty for line in lines], order.shipping_fee)
    if totals.items_total > MAX_ITEMS_TOTAL:
        raise Conflict("Đơn hàng có giá trị quá lớn, vui lòng liên hệ tiệm.")
    if totals.total != data.expected_total:
        raise Conflict("Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng.")
    _check_capacity(db, data.delivery.date, lines, now, exclude_order_id=order.id)

    delivery = data.delivery
    order.lines = lines
    order.delivery_date, order.delivery_time = delivery.date, delivery.time
    order.recipient_name, order.recipient_phone = delivery.name, delivery.phone
    order.address, order.card_message, order.note = delivery.address, delivery.card, data.note
    order.items_total, order.total, order.deposit_amount = totals.items_total, totals.total, totals.deposit_amount
    order.edited_at = now
    db.commit()
    return order


def _timeline(order: Order) -> list[TimelineEntry]:
    """Lần gần nhất đạt mỗi trạng thái, không vượt quá trạng thái hiện tại."""
    reached = {entry.new_status: entry.changed_at for entry in order.history}
    if order.status == CANCELLED:
        shown = (PENDING, CANCELLED)
    else:
        shown = PROGRESS[: PROGRESS.index(order.status) + 1]
    return [
        TimelineEntry(status=status, at=reached[status].astimezone(SHOP_TZ))
        for status in shown
        if status in reached
    ]


def order_fields(db: Session, order: Order) -> dict:
    settings = get_settings_row(db)
    return {
        "code": order.code,
        "token": order.access_token,
        "status": order.status,
        "placed_at": order.placed_at.astimezone(SHOP_TZ),
        "payment_deadline": order.payment_deadline.astimezone(SHOP_TZ),
        "edited_at": order.edited_at.astimezone(SHOP_TZ) if order.edited_at else None,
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
        "can_cancel": can_cancel(order, now_vn()),
        "timeline": _timeline(order),
        "payment": summary_out(order),
    }


def order_out(db: Session, order: Order) -> OrderOut:
    return OrderOut(**order_fields(db, order))


def expire_unpaid_orders(db: Session, now: datetime) -> int:
    """Hủy đơn chờ xác nhận đã quá hạn. Không cần khóa ngày vì hủy chỉ giải phóng chỗ."""
    query = (
        select(Order)
        .where(Order.status == PENDING, Order.payment_deadline <= now)
        # Đơn đang bị giữ (admin, khách) để lần quét sau.
        .with_for_update(skip_locked=True)
    )
    orders = list(db.scalars(query))
    for order in orders:
        record_status(order, CANCELLED, now, "he_thong", None)
    db.commit()
    return len(orders)


# --- Admin ---


def list_orders(
    db: Session,
    d: date | None,
    status: str | None,
    limit: int,
    offset: int,
    delivery_from: date | None = None,
    delivery_to: date | None = None,
    q: str = "",
    payment_status: str | None = None,
    orderer_email: str = "",
) -> list[Order]:
    query = select(Order).options(selectinload(Order.lines), selectinload(Order.history), selectinload(Order.payments))
    if d is not None:
        query = query.where(Order.delivery_date == d)
    if delivery_from is not None:
        query = query.where(Order.delivery_date >= delivery_from)
    if delivery_to is not None:
        query = query.where(Order.delivery_date <= delivery_to)
    query = search.apply(query, q, payment_status)
    if orderer_email:
        query = query.where(func.lower(Order.orderer_email) == orderer_email.strip().lower())
    if status is not None:
        query = query.where(Order.status == status)
    query = query.order_by(Order.delivery_date, Order.delivery_time, Order.id)
    return list(db.scalars(query.limit(limit).offset(offset)))


def get_order(db: Session, order_id: int) -> Order:
    order = db.get(Order, order_id)
    if order is None:
        raise NotFound(NOT_FOUND)
    return order


def expire_if_due(db: Session, order: Order, now: datetime) -> bool:
    """Ghi đơn quá hạn thành đã hủy, không đợi bộ quét."""
    if order.status != PENDING or order.payment_deadline > now:
        return False
    record_status(order, CANCELLED, now, "he_thong", None)
    db.commit()
    return True


EXPIRED = "Đơn đã quá hạn thanh toán và được hủy."


def set_status(db: Session, order_id: int, status: str, actor_id: int) -> Order:
    order = lock_order(db, get_order(db, order_id))
    now = now_vn()
    if expire_if_due(db, order, now):
        if status == CANCELLED:
            return order
        raise Conflict(EXPIRED)
    if order.status == status:
        return order
    if order.status == CANCELLED:
        raise Conflict("Đơn đã hủy, không đổi trạng thái được.")
    if status == PENDING:
        raise Conflict("Không chuyển đơn về Chờ xác nhận được.")
    record_status(order, status, now, "admin", actor_id)
    db.commit()
    return order


def set_shipping_fee(db: Session, order_id: int, shipping_fee: int) -> Order:
    order = lock_order(db, get_order(db, order_id))
    if expire_if_due(db, order, now_vn()):
        raise Conflict(EXPIRED)
    if order.status == CANCELLED:
        raise Conflict("Đơn đã hủy, không sửa được.")
    totals = order_totals([order.items_total], shipping_fee)
    order.shipping_fee, order.total, order.deposit_amount = totals[1:]
    db.commit()
    return order


def restore_order(db: Session, order_id: int, actor_id: int) -> Order:
    """Cứu đơn tự hủy khi tiền về muộn. Chỉ làm được nếu giờ giao chưa qua và ngày đó còn chỗ."""
    order = lock_order(db, get_order(db, order_id))
    now = now_vn()
    last = order.history[-1] if order.history else None
    if order.status != CANCELLED or last is None or last.actor != "he_thong":
        raise Conflict("Chỉ khôi phục được đơn do hệ thống tự hủy.")
    if _delivery_at(order) <= now:
        raise Conflict("Đã quá giờ giao, không khôi phục được.")
    _check_capacity(db, order.delivery_date, order.lines, now, exclude_order_id=order.id)

    summary = summary_of(order)
    pay_now = order.total if order.pay_mode == "full" else order.deposit_amount
    if summary.paid - summary.refunded >= pay_now:
        status = "da_xac_nhan"
    else:
        status = PENDING
        order.payment_deadline = payment_deadline(now, get_effective_day(db, now.date()).working)
    record_status(order, status, now, "admin", actor_id)
    db.commit()
    return order


def admin_order_out(db: Session, order: Order) -> AdminOrderOut:
    history = [
        HistoryOut(
            old_status=entry.old_status,
            new_status=entry.new_status,
            changed_at=entry.changed_at.astimezone(SHOP_TZ),
            actor=entry.actor,
            actor_id=entry.actor_id,
        )
        for entry in order.history
    ]
    return AdminOrderOut(
        **order_fields(db, order), id=order.id, user_id=order.user_id, history=history
    )
