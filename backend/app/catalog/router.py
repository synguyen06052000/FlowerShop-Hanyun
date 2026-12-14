from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.catalog import service
from app.catalog.schemas import CategoryOut
from app.core.db import get_db

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return service.list_categories(db)
