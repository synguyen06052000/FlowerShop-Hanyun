# Nối giao diện khách vào API đơn hàng (thiết kế)

## Mục tiêu

Đặt đơn từ giao diện khách chạy thật qua backend: giá, giờ giao, ngày hết chỗ,
phí giao và tài khoản ngân hàng đều lấy từ server; đơn nằm trong database, không
còn nằm trong trình duyệt.

## Phạm vi

- Làm: `GET /shop/config`, `GET /shop/full-dates`, `POST /orders`,
  `GET /orders/by-token/{token}`; trang "Chuyển khoản" đọc đơn theo `token`.
- Không làm (UI khách đợt 2): tra cứu đơn, trang chi tiết đơn, hủy đơn, danh sách
  đơn của tài khoản. Nút "Xem chi tiết & theo dõi đơn" vẫn dẫn tới trang "sắp có".
- Hotline, email, địa chỉ tiệm chưa có trong backend: giữ làm hằng số ở giao diện.

## Quyết định

| Vấn đề | Quyết định | Lý do |
|---|---|---|
| Nguồn sự thật | Server kiểm tra lại mọi thứ; giao diện chỉ kiểm tra sớm để báo lỗi gần chỗ nhập | Server đã từ chối đơn sai, giao diện không cần lặp lại logic |
| Gửi lại do mạng chập chờn | `request_id` (UUID) sinh một lần cho mỗi lần mở trang thanh toán, gửi lại cùng mã | Backend trả đơn cũ, không tạo thêm |
| Mã trên đường dẫn | `/dat-hang/thanh-cong/:token` (không dùng mã đơn) | Mã đơn đoán được; token là bí mật |
| Lỗi 409 từ server | Quay về bước giao hàng kèm đúng câu của server (như cách trả đơn hiện có) | Dùng lại luồng "đơn bị trả" đã có |
| Cọc | Tính bằng số nguyên `(tổng×3+5)÷10` giống backend | Tránh lệch 1 đồng do số thực |
| Tiền, giờ, phí khi chưa tải xong | Giỏ, giao hàng, thanh toán chờ `/shop/config`; chân trang và trang chủ dùng giá trị mặc định | Không cho khách thấy phí sai ở bước chốt giá |
| Cảnh báo "dữ liệu mẫu" | Bỏ | Đã là tài khoản thật do chủ tiệm nhập |

## Việc còn lại sau plan này

Đơn của khách chưa có trang xem lại sau khi rời trang thành công (cần UI đợt 2);
khách đăng nhập chưa thấy đơn trong tài khoản.
