# Flower Order Website — Thiết kế Backend

> Ngày: 14/12/2026 · Nguồn requirement: [overview.md](../../../overview.md) ·
> Frontend: [2026-12-14-ui-tech-stack-design.md](2026-12-14-ui-tech-stack-design.md)

## Mục đích

Backend FastAPI là nơi giữ dữ liệu và **thực thi mọi quy tắc nghiệp vụ**
(frontend chỉ kiểm tra để hiển thị; backend kiểm tra lại và quyết định).

## Đã chốt với người dùng

-   **Framework:** FastAPI, Python **3.12** (do `uv` quản lý, độc lập với
    Python 3.10 có sẵn trên máy).
-   **Database:** PostgreSQL 17 đã cài trên máy (`D:\PostgresSQL\PostgreSQL17`,
    service `postgresql-x64-17`). Không dùng Docker. Hai database:
    `flowershop` (chạy) và `flowershop_test` (test).
-   **Thư viện:** SQLAlchemy 2 (sync) + Alembic + Pydantic v2; driver
    psycopg 3; quản lý gói `uv`; test bằng pytest trên Postgres thật.
-   **Đăng nhập:** phiên lưu ở server, gửi qua **cookie httpOnly**; admin
    dùng cùng cơ chế, phân biệt bằng vai trò. Google OAuth qua Authlib.
-   **Tự hủy đơn 2 giờ làm việc:** APScheduler chạy trong ứng dụng, quét
    mỗi phút.
-   **Email:** SMTP cấu hình được. **Zalo OA** làm ở plan thông báo.
-   **Ảnh sản phẩm:** lưu ổ đĩa server sau một lớp lưu trữ riêng, để sau
    chuyển sang cloud.
-   **Cấu trúc:** `backend/` cạnh `frontend/`, chia module theo nghiệp vụ.

## Các hướng đã cân nhắc

| Chủ đề | Chọn | Không chọn và lý do |
|---|---|---|
| Database | PostgreSQL | SQLite: khóa dòng kém, rủi ro nhận quá giới hạn ngày khi hai khách tranh chỗ cuối |
| ORM | SQLAlchemy 2 sync | Async: phức tạp hơn, không cần với tải của một shop |
| Phiên đăng nhập | Session server + cookie httpOnly | JWT trong localStorage: dễ lộ qua XSS, khó thu hồi khi đổi mật khẩu |

## Chia thành các plan (mỗi plan chạy và test được độc lập)

1.  **Nền backend:** dự án, database, cấu hình shop (khung giờ giao, giờ
    làm việc, giới hạn đơn/ngày), quy tắc thời gian, tài khoản khách,
    admin, khôi phục mật khẩu, Google.
2.  Sản phẩm, kích thước, ảnh, danh mục, giới hạn sản phẩm/ngày, yêu thích
    (kể cả gộp yêu thích guest).
3.  Đơn hàng, giới hạn nhận đơn (khóa dòng), tự hủy
    (APScheduler), khôi phục đơn, sửa/hủy đơn, gắn đơn Guest vào tài
    khoản, tra cứu đơn Guest, sổ người nhận.
4.  Sổ thanh toán và trạng thái thanh toán tự suy ra.
5.  Thông báo: email, Zalo OA, thông báo trên web.
6.  Báo cáo và Dashboard (doanh thu theo ngày giao đơn hoàn thành; dòng
    tiền theo ngày ghi sổ).

## Quyết định của Claude (người dùng có thể sửa)

-   Cookie phiên `fs_session`, `HttpOnly`, `SameSite=Lax`, hạn 30 ngày;
    cờ `Secure` bật qua cấu hình khi chạy HTTPS.
-   Mật khẩu băm bằng Argon2 (thư viện `pwdlib`), tối thiểu 8 ký tự.
-   Email chuẩn hóa (bỏ khoảng trắng, chữ thường) trước khi lưu/so sánh.
-   Link đặt lại mật khẩu: hạn 1 giờ, dùng một lần; đặt lại thành công thì
    đăng xuất mọi phiên cũ. Yêu cầu đặt lại luôn trả cùng một phản hồi dù
    email có tồn tại hay không.
-   Tài khoản tạo qua Google chưa có số điện thoại: `phone` để trống được,
    frontend nhắc bổ sung (số điện thoại bắt buộc với đăng ký email).
-   `return_to` của đăng nhập Google chỉ nhận đường dẫn nội bộ bắt đầu bằng
    `/`, chống chuyển hướng ra trang lạ.
-   Tạo tài khoản admin bằng lệnh CLI, không có trang đăng ký admin.
-   CORS chỉ cho phép `FRONTEND_URL`, có `allow_credentials`.
