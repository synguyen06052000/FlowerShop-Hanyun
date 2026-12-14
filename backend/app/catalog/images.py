import uuid

from app.core.config import get_settings

MAX_BYTES = 5 * 1024 * 1024
MAX_PER_PRODUCT = 8


def detect_image_type(data: bytes) -> str | None:
    """Nhận loại ảnh theo byte đầu; không tin tên file hay content-type của client."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "webp"
    return None


class LocalImageStorage:
    """Lưu ảnh trên đĩa máy chủ; đổi sang cloud chỉ cần thay lớp này."""

    @property
    def _folder(self):
        return get_settings().media_dir / "products"

    def save(self, data: bytes, ext: str) -> str:
        filename = f"{uuid.uuid4().hex}.{ext}"
        self._folder.mkdir(parents=True, exist_ok=True)
        (self._folder / filename).write_bytes(data)
        return filename

    def delete(self, filename: str) -> None:
        (self._folder / filename).unlink(missing_ok=True)

    def url(self, filename: str) -> str:
        return f"{get_settings().api_base_url.rstrip('/')}/media/products/{filename}"


def get_image_storage() -> LocalImageStorage:
    return LocalImageStorage()
