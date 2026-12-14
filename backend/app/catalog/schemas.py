from datetime import date as Date
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, field_validator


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


SizeCode = Literal["nho", "vua", "lon"]
DailyLimit = Annotated[int, Field(ge=0, le=100_000)]
DbId = Annotated[int, Field(ge=1, le=2_147_483_647)]


class SizeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: SizeCode
    price: Annotated[int, Field(ge=1, le=1_000_000_000)]
    note: text(0, 120) = ""


class ProductIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: text(1, 120)
    flowers: text(1, 500)
    description: text(0, 5000) = ""
    category_ids: Annotated[list[DbId], Field(max_length=50)]
    sizes: Annotated[list[SizeIn], Field(min_length=1, max_length=3)]
    daily_limit: DailyLimit
    is_active: bool = True

    @field_validator("sizes")
    @classmethod
    def _unique_sizes(cls, sizes: list[SizeIn]) -> list[SizeIn]:
        if len({size.id for size in sizes}) != len(sizes):
            raise ValueError("Kích thước bị trùng")
        return sizes


class SizeUpdate(SizeIn):
    note: text(0, 120)


class ProductUpdate(ProductIn):
    """PUT thay toàn bộ: thiếu trường nào cũng bị từ chối, không lấy mặc định đè lên dữ liệu."""

    description: text(0, 5000)
    sizes: Annotated[list[SizeUpdate], Field(min_length=1, max_length=3)]
    is_active: bool


class SizeOut(BaseModel):
    id: str
    name: str
    price: int
    note: str


class ImageOut(BaseModel):
    id: int
    url: str


class ImageOrderIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    image_ids: Annotated[list[DbId], Field(max_length=8)]


class AdminProductOut(BaseModel):
    id: int
    slug: str
    name: str
    flowers: str
    description: str
    is_active: bool
    daily_limit: int
    category_ids: list[int]
    sizes: list[SizeOut]
    images: list[ImageOut]
    created_at: datetime


class ProductOut(BaseModel):
    id: int
    slug: str
    name: str
    categories: list[str]
    flowers: str
    description: str
    images: list[str]
    sizes: list[SizeOut]
    created_at: datetime
    sold_count: int
    daily_limit: int


class DayLimitIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    limit: DailyLimit


class DayLimitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: Date
    limit: int


class DayLimitsOut(BaseModel):
    date: Date
    limits: dict[int, int]
