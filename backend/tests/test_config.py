import pytest

from app.core.config import ENV_FILE, Settings

BACKEND = ENV_FILE.parent


@pytest.mark.parametrize("value", ["", "   "])
def test_blank_media_dir_falls_back_to_default(monkeypatch, value):
    # Path("") là thư mục hiện tại: /media sẽ phát cả file .env.
    monkeypatch.setenv("MEDIA_DIR", value)
    assert Settings().media_dir == BACKEND / "media"


def test_relative_media_dir_is_under_backend(monkeypatch):
    monkeypatch.setenv("MEDIA_DIR", "du-lieu/anh")
    assert Settings().media_dir == BACKEND / "du-lieu" / "anh"
