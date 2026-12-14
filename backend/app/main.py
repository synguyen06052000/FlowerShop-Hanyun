from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from app.auth import google
from app.auth import router as auth
from app.core.config import get_settings
from app.shop import router as shop


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Flower Shop API")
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

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
