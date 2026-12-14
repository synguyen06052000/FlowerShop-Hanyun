from datetime import date as Date
from datetime import time
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, PlainSerializer, model_validator


def _minute_precision(value: time) -> time:
    if value.tzinfo is not None or value.second or value.microsecond:
        raise ValueError("Giờ phải có dạng HH:MM")
    return value


Hour = Annotated[
    time,
    AfterValidator(_minute_precision),
    PlainSerializer(lambda t: t.strftime("%H:%M"), return_type=str),
]
OrderLimit = Annotated[int, Field(ge=0, le=100_000)]


class SettingsBody(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")

    delivery_open: Hour
    delivery_close: Hour
    working_open: Hour
    working_close: Hour
    default_order_limit: OrderLimit

    @model_validator(mode="after")
    def _open_before_close(self):
        if not (self.delivery_open < self.delivery_close and self.working_open < self.working_close):
            raise ValueError("Giờ mở cửa phải trước giờ đóng cửa")
        return self


class OverrideIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    delivery_open: Hour | None = None
    delivery_close: Hour | None = None
    order_limit: OrderLimit | None = None


class DayOut(BaseModel):
    date: Date
    delivery_open: Hour
    delivery_close: Hour
    order_limit: int
