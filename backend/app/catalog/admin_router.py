from typing import Annotated

from fastapi import APIRouter, Depends, Path
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.catalog import service
from app.catalog.schemas import AdminCategoryOut, AdminProductOut, CategoryIn, CategoryPatch, ProductIn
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
def list_products(db: Session = Depends(get_db)):
    return [service.admin_product(p) for p in service.list_products(db)]


@router.get("/products/{product_id}", response_model=AdminProductOut)
def read_product(product_id: Id, db: Session = Depends(get_db)):
    return service.admin_product(service.get_product(db, product_id))


@router.post("/products", status_code=201, response_model=AdminProductOut)
def create_product(data: ProductIn, db: Session = Depends(get_db)):
    return service.admin_product(service.create_product(db, data))


@router.put("/products/{product_id}", response_model=AdminProductOut)
def update_product(product_id: Id, data: ProductIn, db: Session = Depends(get_db)):
    return service.admin_product(service.update_product(db, product_id, data))
