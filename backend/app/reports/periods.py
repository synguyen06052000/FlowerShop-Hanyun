"""Kỳ báo cáo (ngày, tháng, năm) và khoảng ngày mặc định."""

from datetime import date, timedelta
from typing import Literal

Granularity = Literal["day", "month", "year"]

MAX_DAYS = 366
MAX_MONTHS = 60
MAX_YEARS = 20
MIN_YEAR = 2000  # ngoài khoảng này phép cộng ngày hoặc đổi múi giờ có thể tràn số
MAX_YEAR = 2999


class BadRange(ValueError):
    pass


def resolve_range(granularity: Granularity, start: date | None, end: date | None, today: date) -> tuple[date, date]:
    end = end or today
    if start is None:
        if granularity == "day":
            start = end - timedelta(days=6)
        elif granularity == "month":
            start = _month_start(end.year, end.month - 11)
        else:
            start = date(end.year - 4, 1, 1)
    if start > end:
        raise BadRange("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.")
    if start.year < MIN_YEAR or end.year > MAX_YEAR:
        raise BadRange(f"Chỉ hỗ trợ ngày trong các năm {MIN_YEAR}–{MAX_YEAR}.")
    if granularity == "day" and (end - start).days + 1 > MAX_DAYS:
        raise BadRange(f"Báo cáo theo ngày tối đa {MAX_DAYS} ngày.")
    if granularity == "month" and _months(start, end) > MAX_MONTHS:
        raise BadRange(f"Báo cáo theo tháng tối đa {MAX_MONTHS} tháng.")
    if granularity == "year" and end.year - start.year + 1 > MAX_YEARS:
        raise BadRange(f"Báo cáo theo năm tối đa {MAX_YEARS} năm.")
    return start, end


def period_key(granularity: Granularity, d: date) -> str:
    if granularity == "day":
        return d.isoformat()
    if granularity == "month":
        return f"{d.year:04d}-{d.month:02d}"
    return f"{d.year:04d}"


def period_keys(granularity: Granularity, start: date, end: date) -> list[str]:
    keys: list[str] = []
    if granularity == "day":
        d = start
        while d <= end:
            keys.append(period_key("day", d))
            d += timedelta(days=1)
    elif granularity == "month":
        for i in range(_months(start, end)):
            keys.append(period_key("month", _month_start(start.year, start.month + i)))
    else:
        keys = [f"{y:04d}" for y in range(start.year, end.year + 1)]
    return keys


def _months(start: date, end: date) -> int:
    return (end.year - start.year) * 12 + end.month - start.month + 1


def _month_start(year: int, month: int) -> date:
    """Ngày 1 của tháng; `month` có thể ngoài 1..12 và được cuộn sang năm khác."""
    index = year * 12 + (month - 1)
    return date(index // 12, index % 12 + 1, 1)
