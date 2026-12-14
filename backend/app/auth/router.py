import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.auth import service
from app.auth.deps import current_user
from app.auth.models import User
from app.auth.schemas import (
    ChangePasswordIn,
    LoginIn,
    ProfileIn,
    RegisterIn,
    ResetConfirmIn,
    ResetRequestIn,
    UserOut,
)
from app.auth.security import hash_password, normalize_email, verify_password
from app.core.config import get_settings
from app.core.db import get_db
from app.core.email import EmailSender, get_email_sender

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)


def _send_reset_email(sender: EmailSender, to: str, token: str) -> None:
    link = f"{get_settings().frontend_url.rstrip('/')}/dat-lai-mat-khau?token={token}"
    body = (
        "Chào bạn,\n\n"
        "Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu tại Flower Shop. "
        "Mở link sau để đặt mật khẩu mới:\n\n"
        f"{link}\n\n"
        "Link có hiệu lực trong 1 giờ và chỉ dùng được một lần. "
        "Nếu bạn không yêu cầu, hãy bỏ qua thư này.\n"
    )
    try:
        sender.send(to, "Đặt lại mật khẩu Flower Shop", body)
    except Exception:
        # Không báo lỗi ra ngoài: phản hồi khác nhau sẽ lộ email nào có tài khoản.
        logger.exception("Không gửi được thư đặt lại mật khẩu")


@router.post("/register", status_code=201, response_model=UserOut)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)):
    try:
        user = service.register_user(db, data.email, data.password, data.full_name, data.phone)
    except service.EmailTaken:
        raise HTTPException(409, "Email đã được đăng ký") from None
    service.set_session_cookie(response, service.create_session(db, user))
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = service.authenticate(db, data.email, data.password)
    if user is None:
        raise HTTPException(401, "Email hoặc mật khẩu không đúng")
    service.set_session_cookie(response, service.create_session(db, user))
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    token = request.cookies.get(service.SESSION_COOKIE)
    if token:
        service.delete_session(db, token)
    service.clear_session_cookie(response)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    db.commit()
    return user


@router.post("/me/password", status_code=204)
def change_password(
    data: ChangePasswordIn,
    request: Request,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    if user.password_hash is None or not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Mật khẩu hiện tại không đúng")
    user.password_hash = hash_password(data.new_password)
    service.revoke_all_sessions(db, user.id, keep_token=request.cookies[service.SESSION_COOKIE])


@router.post("/password-reset/request", status_code=202)
def request_password_reset(
    data: ResetRequestIn,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    sender: EmailSender = Depends(get_email_sender),
) -> dict:
    token = service.create_reset_token(db, data.email)
    if token:
        # Gửi sau khi đã trả lời, để thời gian phản hồi không phụ thuộc email có tồn tại.
        background.add_task(_send_reset_email, sender, normalize_email(data.email), token)
    return {}


@router.post("/password-reset/confirm", status_code=204)
def confirm_password_reset(data: ResetConfirmIn, db: Session = Depends(get_db)):
    if not service.reset_password(db, data.token, data.new_password):
        raise HTTPException(400, "Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn")
