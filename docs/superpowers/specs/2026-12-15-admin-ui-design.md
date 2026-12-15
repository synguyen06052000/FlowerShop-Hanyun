# UI quản trị đợt 1 (thiết kế)

## Mục tiêu

Chủ tiệm tự vận hành bằng giao diện: nhận đơn, xác nhận, đổi trạng thái, quản lý
mẫu hoa và cấu hình tiệm, không cần gọi API bằng tay.

## Phạm vi

Làm (backend đã có đủ API):

| Màn | Việc |
|---|---|
| Đăng nhập | Email và mật khẩu của tài khoản admin; người không phải admin bị chặn |
| Đơn hàng | Danh sách lọc theo ngày giao và trạng thái; chi tiết đơn (hàng, người đặt, người nhận, thiệp, lịch sử); đổi trạng thái; sửa phí giao của đơn |
| Sản phẩm | Thêm, sửa, ẩn mẫu; 3 kích thước và giá; ảnh (tải lên, xóa); giới hạn số bó theo ngày |
| Danh mục | Thêm, xóa |
| Cấu hình tiệm | Giờ giao, giờ làm việc, giới hạn đơn mặc định, phí giao, tài khoản ngân hàng; ngày ghi đè (giờ giao, giới hạn) |

Chưa làm vì backend chưa có: Dashboard và báo cáo, khách hàng, xác nhận thanh toán
(sổ thanh toán), thông báo, lịch giao dạng Calendar (cần thêm lọc theo khoảng ngày
ở `GET /admin/orders`). Menu hiện các mục này ở dạng "sắp có".

## Quyết định

| Vấn đề | Quyết định | Lý do |
|---|---|---|
| Thư viện | Ant Design (Table, Form, Drawer, Upload, Descriptions), đã chọn ở thiết kế công nghệ | Không đưa vào gói của khách (`check:split`) |
| Đăng nhập | Dùng `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`; tài khoản không phải admin báo "Không có quyền" | Cookie phiên có sẵn; admin tạo bằng lệnh `create-admin` |
| Gọi API | Dùng lại `apiFetch` và TanStack Query; kiểu dữ liệu riêng trong `src/admin/` | Không kéo mã khách vào admin |
| Đổi trạng thái | Chọn trạng thái đích từ danh sách, xác nhận khi hủy đơn; hiện đúng câu lỗi 409 của server | Server là nơi quyết định (đơn quá hạn, đơn đã hủy) |
| Thông báo khi đổi trạng thái | Chưa có (chưa có hệ thống thông báo); tùy chọn "Không gửi thông báo" làm cùng plan thông báo | Tránh nút giả |
| Form sản phẩm và cấu hình | Luôn gửi đủ mọi trường (PUT thay toàn bộ) | Bài học từ review catalog |
| Danh sách đơn | Phân trang theo `limit/offset` của server | Backend giới hạn 200 dòng mỗi lần |

## Việc còn lại sau đợt này

Dashboard, báo cáo, khách hàng, sổ thanh toán, Calendar giao hàng, thông báo.
