# Thiết kế: nối giao diện khách vào API sản phẩm

> Ngày: 15/12/2026 · Backend: [catalog](2026-12-15-backend-catalog-design.md)

## Mục đích

Trang khách hiện sản phẩm thật từ backend thay cho 6 mẫu viết sẵn trong code.
Trước đó sửa 4 lỗi `/code-review` đã tìm thấy ở backend.

## Các hướng đã cân nhắc

| Chủ đề | Chọn | Không chọn và lý do |
|---|---|---|
| Có dữ liệu để xem | Lệnh nạp 6 mẫu kèm ảnh, chạy lại không trùng (**người dùng duyệt**) | Nhập tay qua API: chưa có trang quản trị, rất lâu |
| Backend không chạy | Báo lỗi và nút thử lại (**người dùng duyệt**) | Quay về dữ liệu mẫu: khách có thể đặt theo giá sai |

## Phạm vi

- Từ backend: danh mục, sản phẩm, ảnh, giới hạn mỗi mẫu theo ngày.
- **Vẫn là dữ liệu mẫu:** đơn hàng, ngày hết chỗ, giờ giao, giờ làm việc, phí
  giao, tài khoản ngân hàng, thông tin liên hệ.
- Yêu thích vẫn lưu trên trình duyệt (chưa có màn đăng nhập).
- Mẫu chưa có ảnh hiện ảnh giữ chỗ.
- Cảnh báo số bó ở giỏ hàng dùng giới hạn mặc định ("Ngày thường…"); bước chọn
  ngày và lúc đặt đơn dùng giới hạn của đúng ngày đó.
- Giỏ và yêu thích cũ trên trình duyệt mất vì mã sản phẩm đổi (dữ liệu thử).

## 4 lỗi backend

1. `PUT /admin/products/{id}` phải gửi đủ `is_active`, `description`, `note`.
2. Tải ảnh cùng lúc không được vượt 8 ảnh (khóa dòng sản phẩm).
3. `/media` chỉ phát thư mục `products/`, không phát cả `MEDIA_DIR`.
4. Hai yêu cầu tạo cùng lúc không gây lỗi 500 (sản phẩm, danh mục, giới hạn ngày).
