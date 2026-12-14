# Tiến độ dự án Flower Shop (Hanyun)

> Cập nhật: 14/12/2026. Sửa file này sau mỗi task; chi tiết từng bước nằm
> trong plan (checkbox).

## Tổng quan

| Phần | Trạng thái | Tài liệu |
|---|---|---|
| Requirement nghiệp vụ | Xong | [overview.md](../overview.md) |
| Thiết kế công nghệ frontend / backend | Xong | [specs](superpowers/specs/) |
| Mockup UI (18 màn) | Xong | [UI/ban-cuoi](UI/ban-cuoi/) |
| Nền frontend (6 task) | Xong, đã review (3 điểm nhỏ sửa ở task 1 đợt UI) | [plan](superpowers/plans/2026-12-14-frontend-foundation.md) |
| **UI khách đợt 1: luồng mua hàng** | **Chờ duyệt plan** | [spec](superpowers/specs/2026-12-14-customer-ui-phase1-design.md) · [plan](superpowers/plans/2026-12-14-customer-ui-phase1.md) |
| UI khách đợt 2: đăng nhập, tài khoản, tra cứu và chi tiết đơn | Chưa lập plan | |
| UI quản trị (`/admin`) | Chưa lập plan | |
| Nền backend | Có plan, chưa code | [plan](superpowers/plans/2026-12-14-backend-foundation.md) |
| Backend: sản phẩm, đơn hàng, thanh toán, thông báo, báo cáo | Chưa lập plan | [spec](superpowers/specs/2026-12-14-backend-design.md) |

## UI khách đợt 1

| # | Task | Màn | Trạng thái |
|---|---|---|---|
| 1 | Rà phần nền, theme, khung trang, route | header, footer | Chưa làm |
| 2 | Dữ liệu mẫu và kho lưu trữ | | Chưa làm |
| 3 | Yêu thích, trang chủ | `/` | Chưa làm |
| 4 | Danh sách sản phẩm | `/mau-hoa` | Chưa làm |
| 5 | Giỏ hàng (dữ liệu), chi tiết | `/mau-hoa/:slug` | Chưa làm |
| 6 | Bước 1: giỏ hàng | `/gio-hang` | Chưa làm |
| 7 | Bước 2: giao hàng | `/dat-hang/giao-hang` | Chưa làm |
| 8 | Bước 3: thanh toán, đặt đơn | `/dat-hang/thanh-toan` | Chưa làm |
| 9 | Bước 4: chuyển khoản | `/dat-hang/thanh-cong/:maDon` | Chưa làm |
| 10 | Kiểm tra trên trình duyệt | tất cả | Chưa làm |

## Nhật ký

- 14/12/2026: viết spec và plan cho UI khách đợt 1.
- 14/12/2026: review nền frontend (`a5cdd63..57bace5`): 42 test, build và kiểm tra tách admin đạt; không có lỗi Critical/Important, 7 điểm Minor:
  - sửa ở task 1: hai bản `@ant-design/cssinjs`; chưa có màn báo lỗi route; kiểm tra tách admin chưa bắt được import `antd` trực tiếp.
  - task 10: README còn là mẫu của Vite.
  - để khi làm đăng nhập: gộp yêu thích chỉ gọi một lần, backend gộp idempotent.
  - để khi nối API thật: bỏ dấu `/` cuối `VITE_API_BASE_URL`, không âm thầm dùng `localhost:8000` ở bản build.
  - không sửa: `isWithinHours` bỏ qua giây.
