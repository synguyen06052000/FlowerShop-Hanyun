from datetime import date as Date

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.core.db import get_db
from app.reports import service
from app.reports.periods import BadRange, Granularity, resolve_range
from app.reports.schemas import DashboardOut, SummaryOut, TopProductsOut

router = APIRouter(prefix="/admin/reports", tags=["admin"], dependencies=[Depends(require_admin)])


@router.get("/summary", response_model=SummaryOut, response_model_by_alias=True)
def summary(
    granularity: Granularity = "day",
    from_: Annotated[Date | None, Query(alias="from")] = None,
    to: Date | None = None,
    db: Session = Depends(get_db),
):
    today = service.now_vn().date()
    try:
        start, end = resolve_range(granularity, from_, to, today)
    except BadRange as error:
        raise HTTPException(422, str(error)) from error
    return service.summary(db, granularity, start, end)


@router.get("/top-products", response_model=TopProductsOut, response_model_by_alias=True)
def top_products(
    from_: Annotated[Date | None, Query(alias="from")] = None,
    to: Date | None = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
    db: Session = Depends(get_db),
):
    end = to or service.now_vn().date()
    try:
        # Cùng trần với báo cáo năm, để trang Báo cáo hỏi được đúng khoảng đang xem.
        start, end = resolve_range("year", from_ or end.replace(day=1), end, end)
    except BadRange as error:
        raise HTTPException(422, str(error)) from error
    return service.top_products(db, start, end, limit)


dashboard_router = APIRouter(prefix="/admin/dashboard", tags=["admin"], dependencies=[Depends(require_admin)])


@dashboard_router.get("", response_model=DashboardOut)
def dashboard(db: Session = Depends(get_db)):
    return service.dashboard(db, service.now_vn())
