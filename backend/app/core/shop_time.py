"""Quy tắc thời gian theo giờ Việt Nam. Giữ khớp với frontend orderRules.ts."""

from dataclasses import dataclass
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

SHOP_TZ = ZoneInfo("Asia/Ho_Chi_Minh")


@dataclass(frozen=True)
class DailyHours:
    open: time
    close: time


def now_vn() -> datetime:
    return datetime.now(SHOP_TZ)


def has_at_least_24h_before(delivery_at: datetime, now: datetime) -> bool:
    """Dùng cho đặt trước, hạn sửa và hạn hủy."""
    return delivery_at - now >= timedelta(hours=24)


def is_within_hours(at: datetime, hours: DailyHours) -> bool:
    local = at.astimezone(SHOP_TZ).time().replace(second=0, microsecond=0)
    return hours.open <= local <= hours.close


def payment_deadline(placed_at: datetime, working: DailyHours, hours: int = 2) -> datetime:
    """Thời điểm tự hủy đơn: cộng giờ làm việc, bỏ qua thời gian ngoài giờ."""
    if not working.open < working.close:
        raise ValueError("Giờ làm việc không hợp lệ: giờ mở cửa phải trước giờ đóng cửa")

    cursor = placed_at.astimezone(SHOP_TZ)
    remaining = timedelta(hours=hours)
    while remaining > timedelta():
        opening = datetime.combine(cursor.date(), working.open, SHOP_TZ)
        closing = datetime.combine(cursor.date(), working.close, SHOP_TZ)
        if cursor < opening:
            cursor = opening
        elif cursor >= closing:
            cursor = datetime.combine(cursor.date() + timedelta(days=1), working.open, SHOP_TZ)
        else:
            step = min(remaining, closing - cursor)
            cursor += step
            remaining -= step
    return cursor
