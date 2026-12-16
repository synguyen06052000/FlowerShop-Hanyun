# Đối chiếu giao diện với mockup — bảng chênh lệch và plan

Nguồn đúng: `docs/UI/ban-cuoi/*/code.html` (giao diện), `overview.md` (hành vi). Đối chiếu bằng ảnh chụp 1280px của mockup và app, 16/12/2026.
Mỗi task: test trước cho hành vi mới, sửa, chụp lại và so với mockup rồi mới đánh dấu xong.

## Chênh lệch

| Màn | Lệch so với mockup | Task |
|---|---|---|
| Mọi trang admin | theme antd mặc định (sidebar tối, xanh), không logo, icon, khung giờ làm việc | 1 |
| Dashboard | thẻ, biểu đồ, nhãn hạn còn lại, cảnh báo đầu trang | 2 |
| Đơn hàng | thiếu tìm kiếm, lọc thanh toán, cột "Khách đặt & Email", nhãn màu | 3 |
| Sản phẩm & Danh mục | thiếu ảnh nhỏ, cột danh mục, giá 3 size, tìm tên, danh mục đặt cạnh bảng | 4 |
| Cấu hình | một cột dài, mockup chia hai cột | 5 |
| Lịch giao hàng | chưa có trang (API lọc khoảng ngày giao đã có) | 6 |
| Khách hàng | chưa có trang và API | 7 |
| Chi tiết đơn (khách) | thiếu thanh tiến độ, khối thanh toán đã thu/đã hoàn/còn lại, bố cục 2 cột | 8 |
| Tài khoản | thiếu thẻ hồ sơ, mẫu yêu thích, đổi mật khẩu nên nằm sau nút | 9 |
| Đăng nhập, Tra cứu | đăng nhập thiếu khung ảnh hai cột; tra cứu không canh giữa | 10 |
| Danh sách mẫu hoa | 3 cột, mockup 4 cột; "Hiển thị n mẫu" sai chỗ | 10 |
| Thanh toán, sau đặt đơn | chưa chụp được (cần điền form): chụp và so | 11 |

## Không làm được vì chưa có backend (ghi vào TIEN-DO)

Sổ người nhận, sửa đơn, khôi phục đơn (Backend 3B); chuông thông báo, "Không gửi thông báo lần này" (Backend 5); thông tin tiệm và nội dung chính sách chỉnh được (chưa có trường trong cấu hình).

## Task

1. Theme admin theo token mockup (màu, font, bo góc), khung sidebar + header.
2. Dashboard.
3. Đơn hàng: `GET /admin/orders` thêm `q` (mã, tên, SĐT, email) và `payment_status`; trang theo mockup.
4. Sản phẩm & Danh mục một trang hai cột; `/admin/danh-muc` vẫn mở được.
5. Cấu hình hai cột.
6. `/admin/lich-giao`: xem ngày, tuần, tháng; nhãn nguy cơ trễ, chưa chuẩn bị, đang chuẩn bị.
7. `GET /admin/customers` (gộp theo email người đặt) và `/admin/khach-hang`.
8. Chi tiết đơn phía khách.
9. Tài khoản.
10. Đăng nhập, tra cứu, danh sách mẫu hoa.
11. Thanh toán và sau đặt đơn; chụp lại toàn bộ; cập nhật TIEN-DO.
