from datetime import date as Date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.catalog import service
from app.catalog.images import LocalImageStorage, get_image_storage
from app.catalog.schemas import CategoryOut, DayLimitsOut, ProductOut
from app.core.db import get_db

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return service.list_categories(db)


@router.get("/products", response_model=list[ProductOut])
def list_products(
    db: Session = Depends(get_db), storage: LocalImageStorage = Depends(get_image_storage)
):
    return [service.public_product(p, storage) for p in service.list_products(db, active_only=True)]


@router.get("/products/{slug}", response_model=ProductOut)
def read_product(
    slug: str,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    return service.public_product(service.get_public_product(db, slug), storage)


@router.get("/days/{day}/limits", response_model=DayLimitsOut)
def read_day_limits(day: Date, db: Session = Depends(get_db)):
    return DayLimitsOut(date=day, limits=service.product_limits(db, day))
