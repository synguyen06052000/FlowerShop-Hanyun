# Giao diện Dashboard và Báo cáo (quản trị) — Thiết kế

Nối hai mockup `docs/UI/ban-cuoi/dashboard_qu_n_tr_admin_hanyun` và `b_o_c_o_admin_hanyun` vào API của [backend-reports](2026-12-15-backend-reports-design.md).

## Mục đích

Chủ tiệm mở `/admin` là thấy việc cần làm hôm nay và tiền đang ở đâu; xem doanh thu và dòng tiền theo ngày, tháng, năm.

## Đã chốt với người dùng

- Làm cả hai trang trong một đợt, lập plan rồi làm hết.
- Biểu đồ tự vẽ bằng HTML/CSS, không thêm thư viện.

## Các cách đã cân nhắc (biểu đồ)

| Cách | Được | Mất |
|---|---|---|
| **HTML/CSS (chọn)** | không thêm thư viện, đúng cột đơn giản của mockup | không có trục, tooltip phức tạp; nhiều cột thì cuộn ngang |
| recharts | trục, tooltip, co giãn | thêm thư viện nặng |
| @ant-design/charts | cùng họ antd | nặng nhất |

## Dashboard (`/admin/dashboard`)

- Trang mở đầu của `/admin` và sau đăng nhập.
- Thẻ số: đơn giao hôm nay (và số đã hoàn thành), chờ xác nhận, đang chuẩn bị, đang giao, doanh thu hôm nay (so với hôm qua), doanh thu tháng, đã thu trong tháng, còn phải thu, đã hoàn trong tháng, cần hoàn.
- Số đơn theo trạng thái; biểu đồ doanh thu 7 ngày; bán chạy tháng này.
- "Đơn chưa thanh toán sắp quá hạn": mã đơn, khách đặt, cần thu, hạn còn lại, nút "Xác nhận thu" mở ngăn chi tiết đơn sẵn có (ghi thu ở đó).
- Tự đọc lại mỗi 60 giây và khi đóng ngăn chi tiết.

## Báo cáo (`/admin/bao-cao`)

- Chọn theo ngày / tháng / năm và khoảng "Từ – Đến" (ô ngày, ô tháng hoặc ô năm tương ứng; bỏ trống dùng mặc định của server). Theo tháng/năm gửi trọn kỳ để kỳ đầu không bị cắt.
- Tổng: doanh thu, số đơn hoàn thành, dòng tiền ròng (thu, hoàn), còn phải thu (tại thời điểm xem), cần hoàn.
- Biểu đồ doanh thu; bảng đối chiếu theo kỳ (kỳ mới nhất trên cùng); sản phẩm bán chạy của đúng khoảng đang xem.

## Đổi ở backend

`GET /admin/reports/top-products` nhận khoảng tối đa 20 năm (trước là 366 ngày), để dùng được cùng khoảng với báo cáo tháng/năm.

## Không làm

Lịch giao hàng, trang Khách hàng, trang Thanh toán, xuất file, "% đúng giờ", số đơn hoàn thành theo tuần.

## Quyết định của Claude (người dùng có thể sửa)

- Số tiền trên cột ghi gọn (`9,2tr`); số đầy đủ nằm ở bảng và nhãn trợ năng.
- Lỗi tải hiện thông báo kèm "Thử lại" như trang Đơn hàng.
