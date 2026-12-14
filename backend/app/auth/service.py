from datetime import datetime, timedelta, timezone

from fastapi import Response
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import PasswordResetToken, User, UserSession
from app.auth.security import hash_password, hash_token, new_token, normalize_email, verify_password
from app.core.config import get_settings

SESSION_COOKIE = "fs_session"
SESSION_TTL = timedelta(days=30)
RESET_TTL = timedelta(hours=1)

# Dùng khi email không tồn tại, để thời gian phản hồi không lộ ai có tài khoản.
_DUMMY_HASH = hash_password("khong-ton-tai")


class EmailTaken(Exception):
    pass


def register_user(db: Session, email: str, password: str, full_name: str, phone: str) -> User:
    user = User(email=email, password_hash=hash_password(password), full_name=full_name, phone=phone)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EmailTaken from None
    return user


def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None or user.password_hash is None:
        verify_password(password, _DUMMY_HASH)
        return None
    return user if verify_password(password, user.password_hash) else None


def create_session(db: Session, user: User) -> str:
    token = new_token()
    db.add(UserSession(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=datetime.now(timezone.utc) + SESSION_TTL,
    ))
    db.commit()
    return token


def find_session_user(db: Session, token: str) -> User | None:
    return db.scalar(
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(
            UserSession.token_hash == hash_token(token),
            UserSession.expires_at > datetime.now(timezone.utc),
        )
    )


def delete_session(db: Session, token: str) -> None:
    db.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))
    db.commit()


def revoke_all_sessions(db: Session, user_id: int, keep_token: str | None = None) -> None:
    query = delete(UserSession).where(UserSession.user_id == user_id)
    if keep_token is not None:
        query = query.where(UserSession.token_hash != hash_token(keep_token))
    db.execute(query)
    db.commit()


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_TTL.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=get_settings().session_cookie_secure,
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        SESSION_COOKIE,
        httponly=True,
        samesite="lax",
        secure=get_settings().session_cookie_secure,
    )


def create_reset_token(db: Session, email: str) -> str | None:
    """Trả token thô, hoặc None nếu email không có tài khoản."""
    user = db.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None:
        return None
    token = new_token()
    db.add(PasswordResetToken(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=datetime.now(timezone.utc) + RESET_TTL,
    ))
    db.commit()
    return token


def reset_password(db: Session, token: str, new_password: str) -> bool:
    now = datetime.now(timezone.utc)
    # Đánh dấu đã dùng trong một câu lệnh để hai yêu cầu cùng lúc không dùng được hai lần.
    user_id = db.scalar(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.token_hash == hash_token(token),
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > now,
        )
        .values(used_at=now)
        .returning(PasswordResetToken.user_id)
    )
    if user_id is None:
        return False
    db.get_one(User, user_id).password_hash = hash_password(new_password)
    # Các link đặt lại còn lại cũng hết hiệu lực.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user_id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    revoke_all_sessions(db, user_id)
    return True


def find_or_create_google_user(db: Session, email: str, full_name: str) -> User:
    email = normalize_email(email)
    by_email = select(User).where(User.email == email)
    user = db.scalar(by_email)
    if user is not None:
        return user
    name = full_name.strip()[:120] or email.split("@")[0][:120]
    user = User(email=email, password_hash=None, full_name=name, phone=None)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Một yêu cầu khác vừa tạo cùng email.
        db.rollback()
        return db.scalars(by_email).one()
    return user
