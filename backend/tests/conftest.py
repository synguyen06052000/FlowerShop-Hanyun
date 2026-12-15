from pathlib import Path
from types import SimpleNamespace

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from orders_helpers import NOW
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.security import hash_password, normalize_email
from app.core.config import get_settings
from app.core.db import get_db
from app.core.email import get_email_sender
from app.main import create_app
from app.shop.models import ShopSettings

BACKEND_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def db_engine():
    url = get_settings().test_database_url
    config = Config(BACKEND_DIR / "alembic.ini")
    config.attributes["url"] = url
    command.upgrade(config, "head")
    engine = create_engine(url)
    yield engine
    engine.dispose()


@pytest.fixture
def db(db_engine):
    # Transaction ngoài bao cả test; commit trong ứng dụng chỉ nhả savepoint.
    with db_engine.connect() as connection:
        transaction = connection.begin()
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


@pytest.fixture
def app(db):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    return app


@pytest.fixture
def client(app):
    return TestClient(app)


@pytest.fixture
def make_user(db):
    def make(email="an@mail.com", password="matkhau123", is_admin=False, **kw):
        kw.setdefault("full_name", "An")
        kw.setdefault("phone", "0901234567")
        user = User(
            email=normalize_email(email),
            password_hash=hash_password(password),
            is_admin=is_admin,
            **kw,
        )
        db.add(user)
        db.commit()
        return user

    return make


@pytest.fixture
def login_as():
    def login(client, user, password="matkhau123"):
        response = client.post("/auth/login", json={"email": user.email, "password": password})
        assert response.status_code == 200, response.text

    return login


@pytest.fixture
def admin_client(client, make_user, login_as):
    login_as(client, make_user(email="chu@shop.vn", is_admin=True))
    return client


@pytest.fixture
def outbox(app):
    sent: list[tuple[str, str, str]] = []

    class RecordingSender:
        def send(self, to: str, subject: str, body: str) -> None:
            sent.append((to, subject, body))

    app.dependency_overrides[get_email_sender] = RecordingSender
    return sent


def product_payload(**overrides) -> dict:
    payload = {
        "name": "Bó Hồng Pastel",
        "flowers": "Hoa hồng",
        "description": "",
        "category_ids": [],
        "daily_limit": 5,
        "is_active": True,
        "sizes": [
            {"id": "nho", "price": 480000, "note": ""},
            {"id": "vua", "price": 650000, "note": ""},
            {"id": "lon", "price": 920000, "note": ""},
        ],
    }
    return {**payload, **overrides}


@pytest.fixture
def create_product(admin_client):
    def create(**overrides) -> dict:
        response = admin_client.post("/admin/products", json=product_payload(**overrides))
        assert response.status_code == 201, response.text
        return response.json()

    return create


@pytest.fixture(autouse=True)
def media_dir(tmp_path, monkeypatch):
    # Test không được ghi vào thư mục ảnh thật.
    path = tmp_path / "media"
    monkeypatch.setattr(get_settings(), "media_dir", path)
    return path


@pytest.fixture
def clock(monkeypatch):
    """Đồng hồ của đơn hàng; test đổi `clock.now` để tua thời gian."""
    state = SimpleNamespace(now=NOW)
    for target in ("app.orders.service.now_vn", "app.shop.router.now_vn", "app.reports.service.now_vn"):
        monkeypatch.setattr(target, lambda: state.now)
    return state


@pytest.fixture
def bank(db):
    settings = db.get(ShopSettings, 1)
    settings.bank_name = "Ngân hàng thử"
    settings.bank_account_number = "0123456789"
    settings.bank_account_holder = "TIEM HOA"
    db.commit()


@pytest.fixture
def shop_ready(create_product, client, bank, clock):
    """Một mẫu đang bán, đã có tài khoản nhận tiền; client đã đăng xuất."""
    product = create_product()
    client.cookies.clear()
    return product
