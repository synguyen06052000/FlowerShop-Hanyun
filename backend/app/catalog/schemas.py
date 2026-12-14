from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints


def _no_nul(value: str) -> str:
    # PostgreSQL không lưu được ký tự NUL.
    if "\x00" in value:
        raise ValueError("Chuỗi chứa ký tự không hợp lệ")
    return value


def text(min_length: int, max_length: int):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
        AfterValidator(_no_nul),
    ]


CategoryName = text(1, 80)


class CategoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CategoryName


class CategoryPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CategoryName | None = None
    is_hidden: bool | None = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    slug: str
    name: str


class AdminCategoryOut(CategoryOut):
    id: int
    is_hidden: bool
