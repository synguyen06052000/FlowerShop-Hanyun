from dataclasses import dataclass
from datetime import date as Date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.shop_time import DailyHours, now_vn
from app.shop.models import DayOverride, ShopSettings
from app.shop.schemas import OverrideIn, SettingsBody


class InvalidHours(Exception):
    pass


@dataclass
class EffectiveDay:
    date: Date
    delivery: DailyHours
    working: DailyHours
    order_limit: int


def get_settings_row(db: Session) -> ShopSettings:
    return db.get_one(ShopSettings, 1)


def _delivery_hours(settings, override) -> DailyHours:
    opening = override.delivery_open if override else None
    closing = override.delivery_close if override else None
    return DailyHours(
        opening if opening is not None else settings.delivery_open,
        closing if closing is not None else settings.delivery_close,
    )


def get_effective_day(db: Session, d: Date) -> EffectiveDay:
    settings = get_settings_row(db)
    override = db.get(DayOverride, d)
    limit = override.order_limit if override else None
    return EffectiveDay(
        date=d,
        delivery=_delivery_hours(settings, override),
        working=DailyHours(settings.working_open, settings.working_close),
        order_limit=limit if limit is not None else settings.default_order_limit,
    )


def update_settings(db: Session, data: SettingsBody) -> ShopSettings:
    # Ngày ghi đè một đầu giờ không được thành vô lý khi mặc định đổi; ngày đã qua thì bỏ qua.
    upcoming = db.scalars(
        select(DayOverride).where(DayOverride.date >= now_vn().date()).order_by(DayOverride.date)
    )
    for override in upcoming:
        hours = _delivery_hours(data, override)
        if not hours.open < hours.close:
            raise InvalidHours(
                f"Giờ mới xung đột với cấu hình riêng của ngày {override.date.isoformat()}"
            )
    settings = get_settings_row(db)
    for field in SettingsBody.model_fields:
        setattr(settings, field, getattr(data, field))
    db.commit()
    return settings


def upcoming_override_dates(db: Session) -> list[Date]:
    query = select(DayOverride.date).where(DayOverride.date >= now_vn().date()).order_by(DayOverride.date)
    return list(db.scalars(query))


def set_override(db: Session, d: Date, data: OverrideIn) -> None:
    override = DayOverride(date=d, **{f: getattr(data, f) for f in OverrideIn.model_fields})
    hours = _delivery_hours(get_settings_row(db), override)
    if not hours.open < hours.close:
        raise InvalidHours("Giờ mở cửa phải trước giờ đóng cửa")
    db.merge(override)
    db.commit()


def delete_override(db: Session, d: Date) -> None:
    override = db.get(DayOverride, d)
    if override:
        db.delete(override)
        db.commit()
