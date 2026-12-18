from pydantic import BaseModel, ConfigDict

from app.catalog.schemas import text
from app.orders.schemas import Phone


class RecipientIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: text(0, 40) = ""
    name: text(1, 120)
    phone: Phone
    address: text(1, 300)


class RecipientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    name: str
    phone: str
    address: str
