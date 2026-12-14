"""Lệnh quản trị: python -m app.cli create-admin --email ... --full-name ... | seed-sample"""

import argparse
import sys
from getpass import getpass

from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.schemas import Email, FullName, Password
from app.auth.security import hash_password, normalize_email
from app.auth.service import revoke_all_sessions
from app.catalog.images import LocalImageStorage
from app.core.db import SessionLocal
from app.seed import seed_sample


def create_admin(db: Session, email: str, password: str, full_name: str) -> User:
    """Tạo admin; nếu email đã có thì cấp quyền và đặt lại mật khẩu."""
    email = normalize_email(email)
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email, full_name=full_name)
        db.add(user)
    user.is_admin = True
    user.password_hash = hash_password(password)
    db.commit()
    revoke_all_sessions(db, user.id)
    return user


def main(argv: list[str] | None = None) -> None:
    # Windows chuyển hướng đầu ra bằng cp1252, không in được tiếng Việt.
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    admin = commands.add_parser("create-admin", help="Tạo hoặc nâng quyền tài khoản admin")
    admin.add_argument("--email", required=True)
    admin.add_argument("--full-name", required=True)
    commands.add_parser("seed-sample", help="Nạp 6 mẫu hoa dùng thử")
    args = parser.parse_args(argv)

    if args.command == "seed-sample":
        with SessionLocal() as db:
            created = seed_sample(db, LocalImageStorage())
        print(f"Đã nạp {created} mẫu hoa mới")
        return

    password = getpass("Mật khẩu (ít nhất 8 ký tự): ")
    try:
        email = TypeAdapter(Email).validate_python(args.email)
        full_name = TypeAdapter(FullName).validate_python(args.full_name)
        password = TypeAdapter(Password).validate_python(password)
    except ValidationError as error:
        parser.error("; ".join(e["msg"] for e in error.errors()))

    with SessionLocal() as db:
        create_admin(db, email, password, full_name)
    print(f"Đã tạo tài khoản admin {email}")


if __name__ == "__main__":
    main()
