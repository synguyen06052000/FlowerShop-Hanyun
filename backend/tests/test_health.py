from fastapi.testclient import TestClient

from app.main import create_app


def test_health():
    assert TestClient(create_app()).get("/health").json() == {"status": "ok"}


def test_cors_allows_frontend_with_credentials():
    r = TestClient(create_app()).options("/health", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert r.headers["access-control-allow-credentials"] == "true"


def test_cors_rejects_other_origin():
    r = TestClient(create_app()).options("/health", headers={
        "Origin": "https://evil.com", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in r.headers
