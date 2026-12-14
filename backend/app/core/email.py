import smtplib
from email.message import EmailMessage
from typing import Protocol

from app.core.config import get_settings


class EmailSender(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...


class SmtpEmailSender:
    def send(self, to: str, subject: str, body: str) -> None:
        settings = get_settings()
        message = EmailMessage()
        message["From"] = settings.smtp_from
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)

        implicit_tls = settings.smtp_port == 465
        smtp_class = smtplib.SMTP_SSL if implicit_tls else smtplib.SMTP
        with smtp_class(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if not implicit_tls:
                smtp.ehlo()
                # Có tài khoản thì bắt buộc STARTTLS, không gửi mật khẩu dạng thô.
                if settings.smtp_user or smtp.has_extn("starttls"):
                    smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)


def get_email_sender() -> EmailSender:
    return SmtpEmailSender()
