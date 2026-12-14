from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, EmailStr, Field, StringConstraints

from app.auth.security import normalize_email, normalize_phone


def _normalize_email_input(value: object) -> object:
    return normalize_email(value) if isinstance(value, str) else value


Email = Annotated[EmailStr, BeforeValidator(_normalize_email_input)]
Phone = Annotated[str, AfterValidator(normalize_phone)]
Password = Annotated[str, Field(min_length=8, max_length=128)]
FullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class RegisterIn(BaseModel):
    email: Email
    password: Password
    full_name: FullName
    phone: Phone


class LoginIn(BaseModel):
    email: str
    password: str


class ProfileIn(BaseModel):
    full_name: FullName | None = None
    phone: Phone | None = None


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: Password


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    phone: str | None
    is_admin: bool


class ResetRequestIn(BaseModel):
    email: str


class ResetConfirmIn(BaseModel):
    token: str
    new_password: Password
