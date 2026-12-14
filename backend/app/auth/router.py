from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.auth import service
from app.auth.deps import current_user
from app.auth.models import User
from app.auth.schemas import ChangePasswordIn, LoginIn, ProfileIn, RegisterIn, UserOut
from app.auth.security import hash_password, verify_password
from app.core.db import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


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
