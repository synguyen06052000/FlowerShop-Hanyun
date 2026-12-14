import logging
from datetime import timedelta

from fastapi.testclient import TestClient
from orders_helpers import NOW, place
from sqlalchemy import select
from sqlalchemy.exc import OperationalError

from app.core.config import get_settings
from app.main import create_app
from app.orders import scheduler, service
from app.orders.models import Order

DUE = NOW + timedelta(hours=2)


def _orders(db):
    db.expire_all()
    return list(db.scalars(select(Order).order_by(Order.id)))


def test_expires_only_unpaid_orders_past_the_deadline(client, shop_ready, db):
    for _ in range(2):
        place(client, shop_ready)
    confirmed = _orders(db)[1]
    confirmed.status = "da_xac_nhan"
    db.commit()

    assert service.expire_unpaid_orders(db, DUE - timedelta(minutes=1)) == 0
    assert service.expire_unpaid_orders(db, DUE) == 1
    first, second = _orders(db)
    assert (first.status, second.status) == ("da_huy", "da_xac_nhan")
    entry = first.history[-1]
    assert (entry.old_status, entry.new_status, entry.actor, entry.actor_id) == (
        "cho_xac_nhan", "da_huy", "he_thong", None
    )
    assert service.expire_unpaid_orders(db, DUE) == 0
    assert len(_orders(db)[0].history) == 2


def test_run_once_logs_database_errors(monkeypatch, caplog):
    def broken(db, now):
        raise OperationalError("select", {}, Exception("mất kết nối"))

    monkeypatch.setattr(service, "expire_unpaid_orders", broken)
    with caplog.at_level(logging.ERROR, logger=scheduler.__name__):
        scheduler.run_once()
    assert "Không quét được đơn quá hạn" in caplog.text


def _run_app(monkeypatch, enabled):
    started = []
    real = scheduler.start

    def spy():
        started.append(real())
        return started[-1]

    monkeypatch.setattr(scheduler, "start", spy)
    monkeypatch.setattr(get_settings(), "scheduler_enabled", enabled)
    with TestClient(create_app()) as client:
        assert client.get("/health").status_code == 200
        # APScheduler xóa job khi tắt, nên đọc lúc còn chạy.
        running = [(s.running, [job.trigger.interval for job in s.get_jobs()]) for s in started]
    return started, running


def test_scheduler_runs_with_the_app(monkeypatch):
    started, running = _run_app(monkeypatch, True)
    assert running == [(True, [timedelta(seconds=60)])]
    assert not started[0].running


def test_scheduler_can_be_turned_off(monkeypatch):
    assert _run_app(monkeypatch, False) == ([], [])
