import hashlib
import re
import secrets

from pwdlib import PasswordHash

_passwords = PasswordHash.recommended()  # Argon2


def normalize_email(email: str) -> str:
    return email.strip().lower()


def normalize_phone(phone: str) -> str:
    match = re.fullmatch(r"(?:0|\+84)([0-9]{9})", phone.strip())
    if not match:
        raise ValueError("Số điện thoại không hợp lệ")
    return "0" + match.group(1)


def hash_password(p: str) -> str:
    return _passwords.hash(p)


def verify_password(p: str, h: str) -> bool:
    return _passwords.verify(p, h)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
