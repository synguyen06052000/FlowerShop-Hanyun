# Giao diện admin cho sổ thanh toán

Ngày: 2026-12-15. Trạng thái: duyệt kèm yêu cầu "lập plan rồi implement". Plan: [admin-payments-ui](../plans/2026-12-15-admin-payments-ui.md).
Backend: [backend-payments-design](2026-12-15-backend-payments-design.md) (đã xong). Giao diện admin hiện có: [admin-ui-design](2026-12-15-admin-ui-design.md).

## Vì sao làm

API sổ thanh toán đã có nhưng chủ tiệm chưa dùng được: muốn ghi tiền cọc vẫn phải gọi API. Nút "Đã xác nhận" thủ công không còn là cách đúng, vì đơn nay tự xác nhận khi ghi đủ khoản thu bắt buộc.

## Mục tiêu

1. Trong ngăn chi tiết đơn, chủ tiệm thấy 4 số (tổng, đã thu, đã hoàn, còn phải thu), trạng thái thanh toán và từng dòng sổ.
2. Ghi một khoản thu hoặc hoàn (số tiền, hình thức, ghi chú) và thấy kết quả ngay, kể cả đơn tự sang "Đã xác nhận".
3. Đơn hủy đã thu tiền hiện rõ "Còn phải hoàn" để chủ tiệm không bỏ sót.
4. Danh sách đơn có cột thanh toán.

## Không làm

| Mục | Lý do |
|---|---|
| Sửa/xóa dòng sổ | Backend chỉ cho thêm |
| Lọc danh sách theo trạng thái thanh toán | Backend chưa hỗ trợ |
| Trang "Thanh toán" riêng trên menu | Dashboard/báo cáo làm sau; mục menu vẫn "(sắp có)" |
| Hiển thị cho khách | Là đợt khách sau |

## Thiết kế

- **Danh sách đơn:** thêm cột "Thanh toán" = nhãn trạng thái (`Chưa thanh toán`, `Đã đặt cọc`, `Đã thanh toán đủ`, `Hoàn một phần`, `Hoàn toàn bộ`); đơn có `refund_due > 0` thêm nhãn đỏ "Cần hoàn X".
- **Ngăn chi tiết:** phần "Thanh toán" hiện có được mở rộng: 4 số + nhãn trạng thái; nếu `refund_due > 0` có cảnh báo "Đơn đã hủy, cần hoàn X cho khách"; bảng sổ (thời gian, Thu/Hoàn, số tiền, hình thức, ghi chú), sổ trống hiện "Chưa có khoản nào".
- **Form ghi sổ:** chọn Thu/Hoàn, số tiền, hình thức (Chuyển khoản/Tiền mặt), ghi chú; nút "Ghi vào sổ". Số tiền gợi ý sẵn: Thu = còn phải thu (hoặc khoản bắt buộc còn thiếu nếu đơn chưa xác nhận), Hoàn = cần hoàn (nếu có). Số tiền phải là số nguyên dương.
- **Chống ghi hai lần:** mỗi lần ghi mang một `request_id`; đổi bất kỳ ô nào hoặc ghi thành công thì tạo mã mới; ghi lỗi mạng rồi bấm lại giữ nguyên mã. Nút khóa khi đang gửi.
- **Lỗi từ server** (vượt hạn mức…) hiện nguyên văn trong cảnh báo; form giữ giá trị đã nhập.
- **Sau khi ghi:** đọc lại đơn để trạng thái/tóm tắt đúng (đơn có thể tự xác nhận), làm mới danh sách.

## Quyết định của Claude (người dùng có thể sửa)

- Giữ nguyên các nút đổi trạng thái thủ công (backend vẫn cho); không ẩn nút "Đã xác nhận".
- Hình thức mặc định: "Chuyển khoản" khi đơn chưa xác nhận, "Tiền mặt" khi đơn đang giao hoặc hoàn thành.

## Kiểm chứng

Test từng hành vi với API admin giả; chạy trình duyệt thật: đặt đơn → ghi cọc → đơn tự xác nhận → thu nốt → hủy → hoàn; thử ghi vượt hạn mức; chụp 1280px và 820px.
