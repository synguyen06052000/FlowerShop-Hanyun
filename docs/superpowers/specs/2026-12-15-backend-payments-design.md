# Backend sổ thanh toán

Ngày: 2026-12-15. Trạng thái: chờ duyệt. Plan: [backend-payments](../plans/2026-12-15-backend-payments.md).
Nguồn nghiệp vụ: [overview.md](../../../overview.md) mục 8; chia plan: [backend-design](2026-12-14-backend-design.md) plan 4.

## Vì sao làm

Hiện shop "xác nhận thanh toán" bằng cách tự đổi trạng thái đơn; hệ thống không biết đã thu bao nhiêu, còn phải thu bao nhiêu, đã hoàn bao nhiêu. Đơn cọc 30% thu nốt 70% khi giao, và đơn hủy cần hoàn tiền, cả hai chưa có chỗ ghi. Sổ thanh toán là nguồn số liệu cho báo cáo sau này (Backend 6).

## Mục tiêu

1. Mỗi đơn có sổ ghi từng lần thu/hoàn: loại, số tiền, hình thức, thời gian, người ghi, ghi chú.
2. Đơn luôn có 4 số: tổng giá trị, đã thu, đã hoàn, còn phải thu; cộng trạng thái thanh toán tự suy ra từ sổ.
3. Ghi khoản thu bắt buộc (cọc 30% hoặc 100%) thì đơn tự sang "Đã xác nhận".
4. Đơn hủy mà đã thu tiền thì hệ thống báo rõ "còn phải hoàn" để shop hoàn rồi ghi vào sổ.

## Không làm

| Mục | Lý do |
|---|---|
| Giao diện admin/khách cho sổ | Làm ở đợt frontend sau; plan này chỉ có API |
| Đối soát ngân hàng tự động | Overview ghi là "tương lai" |
| Sửa/xóa dòng sổ | Sổ chỉ thêm, không sửa; nhập nhầm thì ghi dòng đối ứng (xem Quyết định) |
| Khôi phục đơn đã tự hủy | Thuộc Backend 3B; plan này chỉ cho ghi tiền về muộn |
| Sửa đơn làm đổi giá | Thuộc Backend 3B; số "còn phải thu" tự đúng khi 3B đổi `total` |
| Báo cáo/Dashboard | Backend 6 |

## Cách làm (đã cân nhắc)

- **A. Bảng `payments` chỉ thêm, trạng thái và các số tính lúc đọc từ sổ** (chọn): không có số nào lưu riêng nên không thể lệch sổ; đúng yêu cầu "tự cập nhật".
- B. Lưu cột `paid_amount` trên đơn rồi cộng dồn: nhanh hơn nhưng có thể lệch sổ khi lỗi giữa chừng. Bỏ.
- C. Tự tạo dòng hoàn tiền khi hủy: sổ sẽ ghi "đã hoàn" trong khi tiền chưa chuyển. Bỏ; thay bằng số "còn phải hoàn".

## Thiết kế

### Dữ liệu

`payments`: `id`, `order_id` (FK, CASCADE), `request_id` (UUID, duy nhất), `kind` (`thu` | `hoan`), `amount` (số nguyên VND, > 0), `method` (`chuyen_khoan` | `tien_mat`), `recorded_at` (giờ ghi), `actor_id` (admin, SET NULL), `note` (≤ 300, mặc định rỗng).

### Cách tính (hàm thuần, không đụng DB)

- `paid` = tổng dòng `thu`; `refunded` = tổng dòng `hoan`; `net = paid - refunded`.
- `outstanding` = 0 nếu đơn đã hủy, ngược lại `max(total - net, 0)`.
- `refund_due` = `net` nếu đơn đã hủy và `net > 0`, ngược lại 0.
- Trạng thái thanh toán (`payment_status`), xét theo thứ tự:
  1. `refunded > 0` và `net <= 0` → `hoan_toan_bo`
  2. `refunded > 0` → `hoan_mot_phan`
  3. `paid = 0` → `chua_thanh_toan`
  4. `net >= total` → `da_thanh_toan_du`
  5. `net >= deposit_amount` → `da_dat_coc`
  6. còn lại (thu chưa tới 30%) → `chua_thanh_toan`

### API

| Việc | Route | Ai |
|---|---|---|
| Xem sổ | `GET /admin/orders/{id}/payments` → `{summary, entries}` | admin |
| Ghi thu/hoàn | `POST /admin/orders/{id}/payments` body `{request_id, kind, amount, method, note}` → `201 {summary, entries}`; gửi lại cùng `request_id` → `200` kết quả cũ | admin |
| Tóm tắt trong đơn | trường `payment` (`total, paid, refunded, outstanding, refund_due, status`) thêm vào đơn admin (danh sách, chi tiết) và đơn khách | admin, khách |

Khách chỉ thấy tóm tắt, không thấy từng dòng sổ.

### Quy tắc ghi

- `thu` không được vượt `total - net` (kể cả đơn đã hủy, để ghi tiền về muộn). Vượt → 409 "Số tiền thu vượt phần còn phải thu (…đ)."
- `hoan` không được vượt `net`. Vượt → 409 "Số tiền hoàn vượt số tiền đã thu (…đ)."
- Ghi dưới khóa đơn (cùng cách `lock_order` của đơn hàng) để hai lần ghi cùng lúc không vượt hạn mức.
- Sau khi ghi `thu`: nếu đơn đang `cho_xac_nhan`, còn trong hạn thanh toán, và `net >= pay_now` (`deposit_amount` với đơn cọc, `total` với đơn trả đủ) → đơn sang `da_xac_nhan`, ghi vào lịch sử trạng thái với `actor = admin`.
- Đơn đã quá hạn thanh toán: vẫn ghi được tiền, đơn vẫn là `da_huy`, không tự khôi phục; phản hồi có `refund_due`.
- Đổi trạng thái thủ công của admin giữ nguyên như hiện tại.

## Quyết định của Claude (người dùng có thể sửa)

- Số tiền vượt hạn mức bị từ chối thay vì chấp nhận: khách chuyển dư thì shop ghi đúng phần đơn cần và xử lý phần dư ngoài hệ thống (ghi chú). Tránh số "còn phải thu" âm.
- Nhập nhầm sửa bằng dòng `hoan` đối ứng, để lại dấu vết; cái giá là số "đã hoàn" trong báo cáo cao hơn thực tế. Nếu muốn chính xác hơn, thêm cờ "ghi nhầm" ở đợt sau.
- Không cho ghi lùi ngày; `recorded_at` luôn là lúc ghi.
- Thu dưới 30% vẫn tính là "chưa thanh toán" (overview chỉ có 5 trạng thái); số "đã thu" vẫn hiển thị đúng.

## Kiểm chứng

Test từng quy tắc và hàm tính; test hai lần ghi đồng thời (một bị từ chối) và gửi lặp `request_id`; chạy thật: đặt đơn → thu cọc → đơn tự xác nhận → thu nốt khi giao → hủy → thấy `refund_due` → hoàn.
