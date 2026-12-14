import ssl
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.auth.models import PasswordResetToken
from app.core.config import get_settings
from app.core.email import SmtpEmailSender, get_email_sender

INVALID = "Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn"


def _token_from(outbox):
    return outbox[-1][2].split("token=")[1].split()[0]


def _request(client, email="an@mail.com"):
    return client.post("/auth/password-reset/request", json={"email": email})


def _confirm(client, token, password="moi12345"):
    return client.post("/auth/password-reset/confirm",
                       json={"token": token, "new_password": password})


def test_unknown_email_same_response(client, outbox):
    r = _request(client, "khongco@mail.com")
    assert r.status_code == 202 and r.json() == {} and outbox == []


def test_reset_flow_revokes_sessions(client, make_user, login_as, outbox):
    login_as(client, make_user())
    old = client.cookies.get("fs_session")
    r = _request(client, " AN@mail.com")
    assert r.status_code == 202 and r.json() == {}
    assert outbox[-1][0] == "an@mail.com"
    assert "http://localhost:5173/dat-lai-mat-khau?token=" in outbox[-1][2]
    assert _confirm(client, _token_from(outbox)).status_code == 204
    client.cookies.set("fs_session", old)
    assert client.get("/auth/me").status_code == 401
    assert client.post("/auth/login",
                       json={"email": "an@mail.com", "password": "moi12345"}).status_code == 200


def test_token_single_use(client, make_user, outbox):
    make_user()
    _request(client)
    token = _token_from(outbox)
    assert _confirm(client, token).status_code == 204
    r = _confirm(client, token, "khac12345")
    assert r.status_code == 400 and r.json()["detail"] == INVALID


def test_successful_reset_voids_older_links(client, make_user, outbox):
    make_user()
    _request(client)
    older = _token_from(outbox)
    _request(client)
    assert _confirm(client, _token_from(outbox)).status_code == 204
    assert _confirm(client, older, "khac12345").status_code == 400


def test_token_expires_after_1h(client, make_user, outbox, db):
    make_user()
    _request(client)
    row = db.scalars(select(PasswordResetToken)).one()
    lifetime = row.expires_at - datetime.now(timezone.utc)
    assert timedelta(minutes=59) < lifetime <= timedelta(hours=1)
    row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
    assert _confirm(client, _token_from(outbox)).status_code == 400


def test_bad_token_and_short_password(client, make_user, outbox):
    assert _confirm(client, "khong-co").status_code == 400
    make_user()
    _request(client)
    assert _confirm(client, _token_from(outbox), "1234567").status_code == 422
    assert _confirm(client, _token_from(outbox)).status_code == 204


def test_mail_failure_does_not_reveal_account(app, client, make_user):
    class BrokenSender:
        def send(self, to, subject, body):
            raise OSError("SMTP down")

    app.dependency_overrides[get_email_sender] = BrokenSender
    make_user()
    r = _request(client)
    assert r.status_code == 202 and r.json() == {}


def test_smtp_sender_builds_message(monkeypatch):
    sent = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            assert (host, port) == ("localhost", 1025)

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def ehlo(self):
            pass

        def has_extn(self, name):
            return False

        def send_message(self, message):
            sent.append(message)

    monkeypatch.setattr("smtplib.SMTP", FakeSMTP)
    SmtpEmailSender().send("an@mail.com", "Tiêu đề", "Nội dung")
    assert sent[0]["To"] == "an@mail.com" and sent[0]["Subject"] == "Tiêu đề"
    assert sent[0].get_content().strip() == "Nội dung"


@pytest.mark.parametrize("port,smtp_class", [(587, "smtplib.SMTP"), (465, "smtplib.SMTP_SSL")])
def test_smtp_tls_verifies_server_certificate(monkeypatch, port, smtp_class):
    contexts = []

    class FakeSMTP:
        def __init__(self, host, port, timeout, context=None):
            if context:
                contexts.append(context)

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def ehlo(self):
            pass

        def has_extn(self, name):
            return True

        def starttls(self, context=None):
            contexts.append(context)

        def send_message(self, message):
            pass

    monkeypatch.setattr(smtp_class, FakeSMTP)
    monkeypatch.setattr(get_settings(), "smtp_port", port)
    SmtpEmailSender().send("an@mail.com", "s", "b")
    assert contexts and contexts[0] is not None
    assert contexts[0].verify_mode == ssl.CERT_REQUIRED and contexts[0].check_hostname
