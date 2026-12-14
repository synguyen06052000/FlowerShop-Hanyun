import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

MAX_LENGTH = 100


def slugify(text: str) -> str:
    plain = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    slug = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:MAX_LENGTH].rstrip("-")
    return slug or "muc"


def unique_slug(db: Session, model, base: str) -> str:
    slug, number = base, 1
    while db.scalar(select(model.id).where(model.slug == slug)) is not None:
        number += 1
        slug = f"{base}-{number}"
    return slug
