# Backend 3B: sửa đơn, khôi phục đơn, sổ người nhận, gắn đơn vãng lai — Thiết kế

Plan "Backend 3B" trong [backend-design](2026-12-14-backend-design.md). Chỉ có API; giao diện nối vào ở đợt frontend sau (như đã làm với sổ thanh toán). Quy tắc nghiệp vụ nằm ở [overview.md](../../../overview.md) mục 2, 4 và 8.

## Mục đích

Khách đổi ý sau khi đặt (đổi ngày, địa chỉ, thêm bớt hoa) mà không phải hủy đặt lại; shop cứu được đơn tự hủy khi tiền về muộn; khách đặt hàng lại nhanh bằng người nhận đã lưu; đơn đặt lúc chưa đăng nhập về đúng lịch sử mua hàng.

## Đã chốt với người dùng

- Chỉ làm backend; không có giao diện.
- Gắn đơn vãng lai **không tự động** khi đăng ký thường (email chưa xác thực, người lạ đăng ký trước bằng email của khách sẽ thấy đơn của khách). Tự động chỉ với đăng nhập Google; đăng ký thường dùng nút gắn thủ công bằng mã đơn + email/SĐT. Khi có xác thực email thì bật tự động cho cả đăng ký thường (việc sau).
- Các quyết định còn lại ở "Quyết định của mình" bên dưới đã được người dùng đồng ý.

## Không làm

- Giao diện; thông báo (Backend 5); admin sửa nội dung đơn (admin chỉ sửa phí giao như hiện có).
- Khôi phục đơn do khách hoặc admin hủy.
- Tự động hoàn tiền: hoàn vẫn là dòng sổ do admin ghi.
- Đổi hình thức thanh toán (cọc/đủ) hoặc thông tin người đặt (SĐT, email dùng để tra cứu) sau khi đặt.
- Giới hạn tần suất, xác thực email.

## Sửa đơn (khách)

`PUT /orders/by-token/{token}`, dùng đường dẫn bí mật của đơn như hủy đơn (không cần đăng nhập). Thân yêu cầu:

```
{
  "items": [{"product_id": 7, "size": "vua", "qty": 2}, ...],   // như đặt đơn, thay toàn bộ dòng
  "delivery": {"date", "time", "name", "phone", "address", "card"},   // như đặt đơn
  "note": "...",
  "expected_total": 1250000        // tổng khách đang thấy; lệch thì 409 như đặt đơn
}
```

Trả `OrderOut` (đơn sau khi sửa). Đơn thêm trường `edited_at` (null nếu chưa sửa lần nào) ở `OrderOut` và `AdminOrderOut`.

**Điều kiện** (không đạt thì 409 với lý do bằng tiếng Việt, đơn giữ nguyên, không ghi gì):

1. Đơn chưa kết thúc (không phải đã hủy, hoàn thành, hoặc chờ xác nhận quá hạn) và còn ít nhất 24 giờ đến giờ giao **hiện tại** (cùng quy tắc `can_cancel`).
2. Giờ giao **mới** cũng phải trong khung giờ giao của ngày mới và cách bây giờ ít nhất 24 giờ; ngày mới không quá 1 năm.
3. Ngày mới đủ chỗ: nếu đổi ngày thì tổng số đơn của ngày mới (không tính đơn này) còn dưới giới hạn; với mỗi mẫu hoa, số bó mới cộng số bó của các đơn khác trong ngày không vượt giới hạn mẫu của ngày đó. Số bó của chính đơn này không tính hai lần.
4. Mỗi (mẫu, kích thước) chỉ một dòng, như đặt đơn (số lượng cộng dồn). Tối thiểu 1 dòng.
5. Dòng **đã có** trong đơn giữ nguyên tên và đơn giá lúc đặt, kể cả khi mẫu đã ẩn hay đổi giá; được giữ hoặc giảm số lượng. Dòng **mới**, hoặc tăng số lượng của dòng đã có, đòi hỏi mẫu và kích thước còn bán và tính giá hiện tại (phần tăng thêm của dòng đã có cũng theo giá lúc đặt, để một dòng chỉ có một đơn giá).
6. `expected_total` phải bằng tổng mới (giá hàng + phí giao hiện tại của đơn).

**Kết quả:** thay dòng, giao hàng, ghi chú; tính lại `items_total`, `total`, `deposit_amount` bằng `order_totals` với phí giao hiện tại của đơn; đặt `edited_at = now`. Trạng thái, hạn thanh toán, hình thức thanh toán, người đặt không đổi.

**Hệ quả tiền** (không ghi sổ tự động, mọi số suy ra từ sổ):

- Giá tăng: `outstanding` tăng tương ứng, khách chuyển thêm phần chênh, shop ghi thu.
- Giá giảm, đã cọc: `outstanding` giảm theo (cọc 30% tính lại trên tổng mới).
- Giá giảm, đã trả quá tổng mới: phần dư hiện ở `refund_due`; shop hoàn thủ công bằng dòng hoàn (quy tắc hoàn không vượt số đã thu đã có sẵn).

**Thay đổi trong `payments.rules.summarize`:** `refund_due` = `net` nếu đơn đã hủy (như cũ), ngược lại `max(net - total, 0)`. Cập nhật tương ứng truy vấn `receivable` ở `reports/service.py` để Dashboard và báo cáo khớp (có test đối chiếu như hiện có).

**Đồng thời:** khóa ngày giao cũ và ngày giao mới theo thứ tự tăng dần (tránh khóa chéo) rồi đọc lại đơn trước khi kiểm tra. `capacity.order_count` và `capacity.ordered_qty` nhận thêm tham số bỏ qua một đơn.

## Khôi phục đơn (admin)

`POST /admin/orders/{id}/restore`, chỉ admin. Trả `AdminOrderOut`.

**Điều kiện** (409 nếu không đạt):

1. Đơn đang `da_huy` và lần hủy gần nhất do `he_thong` (tự hủy quá hạn). Đơn khách hoặc admin hủy: từ chối.
2. Giờ giao vẫn còn ở tương lai (không đòi 24 giờ, vì đây là việc của shop).
3. Ngày giao còn chỗ: số đơn đang giữ chỗ (không tính đơn này) dưới giới hạn ngày, và số bó từng mẫu không vượt giới hạn mẫu của ngày. Hết chỗ: từ chối, shop hoàn tiền bằng sổ.

**Kết quả:** nếu số đã thu ròng đủ số phải trả ngay (`pay_now`) thì về `da_xac_nhan`; không thì về `cho_xac_nhan` với hạn thanh toán mới tính từ lúc khôi phục (giờ làm việc như đặt đơn). Ghi một dòng lịch sử `da_huy → trạng thái mới`, người thực hiện là admin. Khóa ngày giao trong suốt thao tác.

## Sổ người nhận

Bảng `recipients`: `id`, `user_id` (xóa tài khoản thì xóa theo), `label` (≤ 40, có thể rỗng), `name` (≤ 120), `phone` (chuẩn hóa như `Phone` của đặt đơn), `address` (≤ 300), `created_at`. Chỉ khách đã đăng nhập; mục của người khác trả 404.

- `GET /me/recipients` — mới nhất trước.
- `POST /me/recipients` — 201; đã đủ 20 mục thì 409 "Sổ người nhận đã đủ 20 mục".
- `PUT /me/recipients/{id}` — thay toàn bộ trường.
- `DELETE /me/recipients/{id}` — 204.

Cùng bộ trường với phần giao hàng của đặt đơn (tên, SĐT, địa chỉ) để giao diện điền thẳng vào form. Không có cờ mặc định.

## Gắn đơn vãng lai

- **Thủ công:** `POST /me/orders/claim` với `{code, contact}` (như tra cứu). Dùng lại `service.lookup`. Đơn chưa có chủ thì gắn vào khách đang đăng nhập; đã là của chính khách thì trả lại nguyên; đã thuộc tài khoản khác thì trả cùng lỗi "Không tìm thấy đơn hàng". Trả `OrderOut`.
- **Tự động, chỉ đăng nhập Google:** sau khi xác định người dùng, nếu tài khoản **không có mật khẩu** (`password_hash` là null, tức chỉ Google), gắn mọi đơn chưa có chủ có email người đặt (không phân biệt hoa thường) trùng email tài khoản. Chạy mỗi lần đăng nhập Google để nhặt cả đơn đặt sau lần trước. Tài khoản có mật khẩu bị bỏ qua: có thể do người lạ đăng ký trước bằng email này (rủi ro đã ghi trong tiến độ).
- Không gắn theo số điện thoại tự động (không có gì xác thực số).

## Quyết định của mình (đã được đồng ý)

- Dòng đơn đã có giữ giá cũ; dòng mới lấy giá hiện tại; phí giao giữ nguyên.
- Khôi phục chỉ cho đơn hệ thống tự hủy, giờ giao còn ở tương lai.
- Sổ người nhận tối đa 20 mục.
- `PUT` thay toàn bộ nội dung đơn (không `PATCH`), vì giao diện sửa gửi lại cả form.

## Đánh đổi đã cân nhắc

| Cách | Vì sao chọn / bỏ |
|---|---|
| Sửa đơn bằng `PUT` thay toàn bộ, kiểm tra lại như đặt đơn | **Chọn.** Dùng lại quy tắc có sẵn, một đường duy nhất để giữ chỗ đúng. |
| Sửa đơn bằng nhiều lệnh nhỏ (đổi ngày, đổi số lượng riêng) | Bỏ: nhiều bước trung gian có thể làm đơn tạm vượt giới hạn hoặc sai giá. |
| Tự ghi dòng sổ khi giá đổi | Bỏ: tiền thật phải do shop xác nhận; sổ chỉ ghi tiền đã thu hoặc đã hoàn thật. |
| Khôi phục bằng cách cho đơn hủy sống lại ở mọi trường hợp | Bỏ: khách chủ động hủy thì không có lý do cứu. |

## Migration

`0013`: thêm cột `orders.edited_at` (nullable, timestamptz) và bảng `recipients` (chỉ mục `user_id`). `alembic check` phải sạch.

## Rủi ro và điểm cần test riêng

- Hai lần sửa đơn song song, hoặc sửa đồng thời với admin đổi trạng thái hoặc ghi sổ: khóa ngày và khóa đơn như `cancel_by_customer`.
- Sửa sang ngày vừa đủ chỗ và hai khách tranh nhau chỗ cuối.
- Sửa đơn mà mẫu đã ẩn: giữ nguyên hoặc giảm được, tăng thì từ chối.
- Giờ giao đúng mốc 24 giờ (hiện tại và mới).
- `refund_due` khớp giữa đơn lẻ và Dashboard.
- Khôi phục đơn khi tiền đã về trước đó nhưng đơn lại bị hủy (đã thu đủ cọc thì về `da_xac_nhan`).
- Gắn thủ công: đơn của tài khoản khác, mã đúng nhưng liên hệ sai, đơn đã gắn rồi.
- Google tự gắn: tài khoản có mật khẩu không bị gắn; email khác hoa thường vẫn khớp.
