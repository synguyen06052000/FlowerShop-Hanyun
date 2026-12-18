import logging

import httpx
from authlib.integrations.starlette_client import OAuth, OAuthError
from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.auth import service
from app.core.config import get_settings
from app.core.db import get_db
from app.orders import service as orders

router = APIRouter(prefix="/auth/google", tags=["auth"])
logger = logging.getLogger(__name__)

oauth = OAuth()
oauth.register(
    name="google",
    client_id=get_settings().google_client_id,
    client_secret=get_settings().google_client_secret,
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_kwargs={"scope": "openid email profile"},
)


def safe_return_to(value: str | None) -> str:
    """Chỉ nhận đường dẫn nội bộ; trình duyệt coi "\\" như "/" và bỏ qua ký tự điều khiển."""
    if not value or not value.startswith("/") or value.startswith("//"):
        return "/"
    if "\\" in value or not value.isprintable():
        return "/"
    return value


def _frontend(path: str) -> RedirectResponse:
    return RedirectResponse(get_settings().frontend_url.rstrip("/") + path, status_code=302)


@router.get("/login")
async def google_login(request: Request, return_to: str | None = None):
    request.session["return_to"] = safe_return_to(return_to)
    redirect_uri = f"{get_settings().api_base_url.rstrip('/')}/auth/google/callback"
    return await oauth.google.authorize_redirect(request, redirect_uri)


def _start_session(db: Session, email: str, full_name: str) -> str:
    user = service.find_or_create_google_user(db, email, full_name)
    orders.attach_guest_orders(db, user)
    return service.create_session(db, user)


@router.get("/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    failed = "/dang-nhap?loi=google"
    try:
        token = await oauth.google.authorize_access_token(request)
    except (OAuthError, httpx.HTTPError):
        logger.warning("Đăng nhập Google thất bại", exc_info=True)
        return _frontend(failed)

    info = token.get("userinfo") or {}
    if info.get("email_verified") is not True or not info.get("email"):
        return _frontend(failed)

    session_token = await run_in_threadpool(_start_session, db, info["email"], info.get("name") or "")
    response = _frontend(safe_return_to(request.session.pop("return_to", None)))
    service.set_session_cookie(response, session_token)
    return response
