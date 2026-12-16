from datetime import date as Date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.core.db import get_db
from app.core.shop_time import now_vn
from app.orders import capacity
from app.shop import service
from app.shop.schemas import BankOut, ConfigOut, DayOut, FullDatesOut, OverrideIn, SettingsBody

router = APIRouter(prefix="/shop", tags=["shop"])
MAX_RANGE_DAYS = 366
admin_router = APIRouter(prefix="/admin/shop", tags=["admin"], dependencies=[Depends(require_admin)])


def _day_out(db: Session, d: Date) -> DayOut:
    day = service.get_effective_day(db, d)
    return DayOut(
        date=day.date,
        delivery_open=day.delivery.open,
        delivery_close=day.delivery.close,
        order_limit=day.order_limit,
    )


@router.get("/config", response_model=ConfigOut)
def read_config(db: Session = Depends(get_db)):
    settings = service.get_settings_row(db)
    return ConfigOut(
        delivery_open=settings.delivery_open,
        delivery_close=settings.delivery_close,
        working_open=settings.working_open,
        working_close=settings.working_close,
        shipping_fee=settings.shipping_fee,
        bank=BankOut(
            name=settings.bank_name,
            account_number=settings.bank_account_number,
            account_holder=settings.bank_account_holder,
        ),
    )


@router.get("/days/{day}", response_model=DayOut)
def read_day(day: Date, db: Session = Depends(get_db)):
    return _day_out(db, day)


@router.get("/full-dates", response_model=FullDatesOut)
def read_full_dates(
    start: Annotated[Date, Query(alias="from")],
    end: Annotated[Date, Query(alias="to")],
    db: Session = Depends(get_db),
):
    if not 0 <= (end - start).days < MAX_RANGE_DAYS:
        raise HTTPException(422, f"Khoảng ngày phải từ 1 đến {MAX_RANGE_DAYS} ngày.")
    return FullDatesOut(dates=capacity.full_dates(db, start, end, now_vn()))


@admin_router.get("/settings", response_model=SettingsBody)
def read_settings(db: Session = Depends(get_db)):
    return service.get_settings_row(db)


@admin_router.put("/settings", response_model=SettingsBody)
def write_settings(data: SettingsBody, db: Session = Depends(get_db)):
    try:
        return service.update_settings(db, data)
    except service.InvalidHours as error:
        raise HTTPException(422, str(error)) from None


@admin_router.get("/days", response_model=list[DayOut])
def list_special_days(db: Session = Depends(get_db)):
    """Các ngày từ hôm nay có cấu hình riêng, kèm giá trị đang áp dụng."""
    return [_day_out(db, day) for day in service.upcoming_override_dates(db)]


@admin_router.put("/days/{day}", response_model=DayOut)
def write_day(day: Date, data: OverrideIn, db: Session = Depends(get_db)):
    try:
        service.set_override(db, day, data)
    except service.InvalidHours as error:
        raise HTTPException(422, str(error)) from None
    return _day_out(db, day)


@admin_router.delete("/days/{day}", status_code=204)
def delete_day(day: Date, db: Session = Depends(get_db)):
    service.delete_override(db, day)
