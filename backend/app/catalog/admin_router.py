from datetime import date as Date
from typing import Annotated

from fastapi import APIRouter, Depends, Path, UploadFile
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.catalog import service
from app.catalog.images import MAX_BYTES, LocalImageStorage, get_image_storage
from app.catalog.schemas import (
    AdminCategoryOut,
    AdminProductOut,
    CategoryIn,
    CategoryPatch,
    DayLimitIn,
    DayLimitOut,
    ImageOrderIn,
    ImageOut,
    ProductIn,
    ProductUpdate,
)
from app.core.db import get_db

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

Id = Annotated[int, Path(ge=1, le=2_147_483_647)]


@router.get("/categories", response_model=list[AdminCategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return service.list_categories(db, include_hidden=True)


@router.post("/categories", status_code=201, response_model=AdminCategoryOut)
def create_category(data: CategoryIn, db: Session = Depends(get_db)):
    return service.create_category(db, data.name)


@router.patch("/categories/{category_id}", response_model=AdminCategoryOut)
def update_category(category_id: Id, data: CategoryPatch, db: Session = Depends(get_db)):
    return service.update_category(db, category_id, data)


@router.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: Id, db: Session = Depends(get_db)):
    service.delete_category(db, category_id)


@router.get("/products", response_model=list[AdminProductOut])
def list_products(db: Session = Depends(get_db), storage: LocalImageStorage = Depends(get_image_storage)):
    return [service.admin_product(p, storage) for p in service.list_products(db)]


@router.get("/products/{product_id}", response_model=AdminProductOut)
def read_product(
    product_id: Id,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    return service.admin_product(service.get_product(db, product_id), storage)


@router.post("/products", status_code=201, response_model=AdminProductOut)
def create_product(
    data: ProductIn,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    return service.admin_product(service.create_product(db, data), storage)


@router.put("/products/{product_id}", response_model=AdminProductOut)
def update_product(
    product_id: Id,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    return service.admin_product(service.update_product(db, product_id, data), storage)


@router.post("/products/{product_id}/images", status_code=201, response_model=ImageOut)
def upload_image(
    product_id: Id,
    file: UploadFile,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    # Đọc dư 1 byte là đủ biết file quá cỡ.
    data = file.file.read(MAX_BYTES + 1)
    return service.image_out(service.add_image(db, product_id, data, storage), storage)


@router.put("/products/{product_id}/images/order", response_model=list[ImageOut])
def reorder_images(
    product_id: Id,
    data: ImageOrderIn,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    return [service.image_out(i, storage) for i in service.reorder_images(db, product_id, data.image_ids)]


@router.delete("/products/{product_id}/images/{image_id}", status_code=204)
def delete_image(
    product_id: Id,
    image_id: Id,
    db: Session = Depends(get_db),
    storage: LocalImageStorage = Depends(get_image_storage),
):
    service.delete_image(db, product_id, image_id, storage)


@router.get("/products/{product_id}/days", response_model=list[DayLimitOut])
def list_day_limits(product_id: Id, db: Session = Depends(get_db)):
    return service.list_day_limits(db, product_id)


@router.put("/products/{product_id}/days/{day}", response_model=DayLimitOut)
def set_day_limit(product_id: Id, day: Date, data: DayLimitIn, db: Session = Depends(get_db)):
    return service.set_day_limit(db, product_id, day, data.limit)


@router.delete("/products/{product_id}/days/{day}", status_code=204)
def delete_day_limit(product_id: Id, day: Date, db: Session = Depends(get_db)):
    service.delete_day_limit(db, product_id, day)
