from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from app.auth import google
from app.auth import router as auth
from app.catalog import admin_router as catalog_admin
from app.catalog import router as catalog
from app.catalog import service as catalog_service
from app.core.config import get_settings
from app.favorites import router as favorites
from app.orders import admin_router as orders_admin
from app.orders import customers
from app.orders import router as orders
from app.orders import scheduler
from app.payments import router as payments
from app.recipients import router as recipients
from app.reports import router as reports
from app.shop import router as shop


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        job = scheduler.start() if settings.scheduler_enabled else None
        yield
        if job:
            job.shutdown(wait=False)

    app = FastAPI(title="Flower Shop API", lifespan=lifespan)
    # Authlib lưu OAuth state trong phiên ký này; phiên đăng nhập dùng cookie riêng.
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.session_secret,
        https_only=settings.session_cookie_secure,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_url],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router)
    app.include_router(google.router)
    app.include_router(shop.router)
    app.include_router(shop.admin_router)
    app.include_router(catalog.router)
    app.include_router(catalog_admin.router)
    app.include_router(favorites.router)
    app.include_router(orders.router)
    app.include_router(orders_admin.router)
    app.include_router(customers.router)
    app.include_router(payments.router)
    app.include_router(recipients.router)
    app.include_router(reports.router)
    app.include_router(reports.dashboard_router)

    @app.exception_handler(catalog_service.NotFound)
    def not_found(request: Request, error: Exception):
        return JSONResponse({"detail": str(error)}, status_code=404)

    @app.exception_handler(catalog_service.Conflict)
    def conflict(request: Request, error: Exception):
        return JSONResponse({"detail": str(error)}, status_code=409)

    @app.exception_handler(catalog_service.Invalid)
    def invalid(request: Request, error: Exception):
        return JSONResponse({"detail": str(error)}, status_code=422)

    @app.exception_handler(catalog_service.TooLarge)
    def too_large(request: Request, error: Exception):
        return JSONResponse({"detail": str(error)}, status_code=413)

    # Chỉ phát thư mục ảnh, không phát cả MEDIA_DIR (có thể trỏ vào chỗ chứa .env).
    images_dir = settings.media_dir / "products"
    images_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media/products", StaticFiles(directory=images_dir), name="media")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
