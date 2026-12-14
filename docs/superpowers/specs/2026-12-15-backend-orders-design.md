# Thiết kế: backend đơn hàng, phần A (nhận và xử lý đơn)

> Ngày: 15/12/2026 · Requirement: [overview.md](../../../overview.md) mục 4, 6–8 ·
> Nền: [backend-design](2026-12-14-backend-design.md)

## Mục đích

Khách đặt đơn thật; máy chủ kiểm tra lại giá, giờ và chỗ còn trống; shop theo
dõi và xử lý đơn. Thay phần đơn đang giả trên giao diện.

## Các hướng đã cân nhắc

| Chủ đề | Chọn | Không chọn và lý do |
|---|---|---|
| Phạm vi | Tách hai plan (**người dùng chọn**) | Gộp một: rất dài, lâu mới dùng được |
| Giữ chỗ cuối cùng | Khóa theo ngày giao trong database (advisory lock) | Khóa dòng: ngày chưa có dòng nào để khóa |
| Đơn quá hạn | Không tính vào giới hạn ngay khi quá hạn; bộ quét mỗi phút ghi trạng thái hủy | Chỉ dựa bộ quét: chỗ bị giữ thêm, admin có thể xác nhận đơn đã quá hạn |

## Phạm vi

- **Phần A:** đặt đơn, giới hạn đơn/ngày và số bó từng mẫu/ngày, tự hủy sau 2
  giờ làm việc, tra cứu, khách hủy đơn, lịch sử đơn của tài khoản, admin đổi
  trạng thái kèm lịch sử và sửa phí giao, cấu hình phí giao và tài khoản ngân
  hàng.
- **Phần B (plan sau):** khách sửa đơn, khôi phục đơn đã tự hủy, sổ người nhận,
  gắn đơn Guest vào tài khoản.
- **Ngoài cả hai:** sổ thanh toán, thông báo, báo cáo, nối giao diện.

## Quy tắc

- Đơn lưu lại tên mẫu, tên cỡ và giá lúc đặt.
- Giới hạn từng mẫu tính **cộng dồn mọi đơn còn hiệu lực trong ngày**, mọi cỡ.
- Đơn còn hiệu lực: chưa hủy, và không phải đơn "Chờ xác nhận" đã quá hạn.
- Mã đơn `HY` + năm tháng ngày đặt + 4 ký tự ngẫu nhiên.
- Mỗi đơn có một đường dẫn bí mật để xem và hủy.
- Tra cứu bằng mã đơn + số điện thoại hoặc email **người đặt** (không dùng số
  người nhận, để người nhận không thấy giá và bất ngờ).
- Admin được bỏ bước và lùi trạng thái, trừ lùi về "Chờ xác nhận" (sẽ kích hoạt
  lại tự hủy). Đơn đã hủy không đổi nữa. Đơn quá hạn không xác nhận được.
- Khách hủy được khi còn ít nhất 24 giờ trước giờ giao và đơn chưa hoàn thành.
  Hoàn tiền ghi ở plan sổ thanh toán.
- Giá thay đổi giữa lúc xem và lúc đặt: từ chối và báo cho khách, không âm thầm
  tính giá mới.
- Bấm đặt hai lần hoặc mạng gửi lại không tạo hai đơn.
- Chưa cấu hình tài khoản ngân hàng thì không nhận đơn, để khách không chuyển
  tiền vào tài khoản giả.
- Cọc = 30% của tổng gồm phí giao, làm tròn đến đồng.
