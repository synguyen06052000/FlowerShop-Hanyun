# Flower Order Website — Thiết kế công nghệ giao diện (Frontend)

> Ngày: 14/12/2026 · Nguồn requirement: [overview.md](../../../overview.md)

## Mục đích

Chốt nền tảng frontend cho cả trang khách hàng và trang quản trị, để các
bước thiết kế sau (sitemap, UI, tích hợp API) có cơ sở thống nhất.

## Đã chốt bởi người dùng

-   **Frontend:** React, build bằng **Vite** (SPA), dùng chung cho trang
    khách và trang quản trị.
-   **Backend:** FastAPI.
-   **Thư viện giao diện:** trộn hai bộ trong cùng một ứng dụng Vite:
    -   Trang khách (`/`): **Tailwind CSS + shadcn/ui**.
    -   Trang quản trị (`/admin`): **Ant Design** (kèm locale tiếng Việt).

## Các hướng đã cân nhắc

| Hướng | Ưu | Nhược | Kết quả |
|---|---|---|---|
| Next.js một app | Link chia sẻ có ảnh preview, SEO tốt | Phải học thêm render phía máy chủ | Không chọn |
| **Vite + React cho cả hai** | Đơn giản, dễ học | Không có preview link/SEO cho trang sản phẩm | **Chọn** |
| Next.js (khách) + Vite (admin) | Mỗi phần đúng công cụ | Hai codebase | Không chọn |

| Thư viện UI | Ưu | Nhược | Kết quả |
|---|---|---|---|
| Tailwind + shadcn/ui cho cả hai | Trang khách đẹp, có chất riêng | Admin phải tự lắp nhiều | Không chọn |
| Ant Design cho cả hai | Admin rất nhanh | Trang khách giống phần mềm quản lý | Không chọn |
| **Tailwind + shadcn/ui (khách) + Ant Design (admin)** | Mỗi phần dùng công cụ hợp nhất | Hai bộ giao diện phải duy trì | **Chọn** |

-   **Chọn ngày và giờ:** dùng component lịch/giờ có sẵn (trang khách:
    Calendar của shadcn/ui và ô nhập giờ; trang quản trị: DatePicker,
    TimePicker của Ant Design). Không thiết kế lịch riêng; điều kiện hợp lệ
    (24 giờ, khung giờ giao, ngày hết chỗ) kiểm tra trong code.

## Thư viện dùng chung (đề xuất của Claude, người dùng đã đồng ý)

-   **TypeScript**.
-   **React Router**: định tuyến; hai nhánh `/` và `/admin`.
-   **TanStack Query**: gọi API FastAPI, cache, tự làm mới dữ liệu.
-   **React Hook Form + Zod**: form và kiểm tra dữ liệu phía khách.
-   **dayjs** + plugin timezone, cố định **Asia/Ho_Chi_Minh**: tính mốc
    24 giờ, khung giờ giao, 2 giờ làm việc.

## Quyết định của Claude (người dùng có thể sửa)

-   **Tách bundle theo nhánh:** trang `/admin` được lazy-load, để khách
    không phải tải Ant Design.
-   **Tránh xung đột CSS:** Tailwind preflight có thể làm lệch style của
    Ant Design. Dùng CSS cascade layers (`StyleProvider layer` của
    Ant Design v5 + `@layer` của Tailwind) để hai bộ không đè nhau.
-   **Lịch giao hàng (admin):** dùng **FullCalendar** thay cho Calendar
    của Ant Design, vì cần xem theo ngày/tuần, không chỉ theo tháng.
-   **Biểu đồ doanh thu:** dùng **Recharts**.
-   **Yêu thích của khách vãng lai:** lưu ở `localStorage`, gộp vào tài
    khoản khi đăng nhập (theo requirement mục 2).
-   **Đăng nhập Google:** dùng luồng OAuth do backend FastAPI xử lý,
    frontend chỉ chuyển hướng và nhận phiên đăng nhập.

## Ngoài phạm vi / để sau

-   **Preview link Zalo/Facebook và SEO:** chưa làm. Cách khắc phục sau
    này mà không đổi frontend: FastAPI trả trang HTML nhỏ có thẻ Open
    Graph (ảnh, tiêu đề, giá) cho bot đọc link, người thật được chuyển
    về trang React.
-   Thiết kế màn hình chi tiết, sitemap, database: thuộc các bước sau.

## Để lại cho người triển khai

-   Cấu trúc thư mục, cách đặt tên component.
-   Phiên bản cụ thể của từng thư viện (chọn bản ổn định mới nhất).
-   Cách lưu phiên đăng nhập (cookie httpOnly hay token) — thống nhất
    với backend khi thiết kế API.
