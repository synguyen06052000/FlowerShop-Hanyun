"""Quét đơn quá hạn thanh toán mỗi phút. Chạy nhiều tiến trình cũng được (skip_locked)."""

import logging

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.core import db as database
from app.core.shop_time import now_vn
from app.orders import service

logger = logging.getLogger(__name__)

INTERVAL_SECONDS = 60


def run_once() -> None:
    try:
        with Session(database.engine) as db:
            count = service.expire_unpaid_orders(db, now_vn())
    except Exception:
        logger.exception("Không quét được đơn quá hạn")
        return
    if count:
        logger.info("Đã tự hủy %d đơn quá hạn thanh toán", count)


def start() -> BackgroundScheduler:
    scheduler = BackgroundScheduler(timezone="Asia/Ho_Chi_Minh")
    scheduler.add_job(run_once, "interval", seconds=INTERVAL_SECONDS)
    scheduler.start()
    return scheduler
