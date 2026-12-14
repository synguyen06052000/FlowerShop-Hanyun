# Thiết kế: đặt hàng theo từng bước

> Ngày: 14/12/2026 · Bổ sung cho
> [thiết kế một đơn một lần giao](2026-12-14-single-delivery-order-design.md)

## Mục đích

Màn "Giỏ hàng & Thanh toán" hiện gộp mọi thứ vào một trang dài. Chia bước
để khách đỡ ngợp và ít bỏ dở.

**Không làm:** pop-up thanh toán; đổi quy tắc đặt hàng hay thanh toán.

## Các hướng đã cân nhắc

| Hướng | Được | Mất | Kết quả |
|---|---|---|---|
| **A. Trang riêng, chia bước** | Mỗi bước ngắn, lỗi báo tại chỗ, nút Back chạy đúng | Thêm hai lần bấm | **Người dùng chọn** |
| B. Pop-up có thanh tiến độ | Không rời trang đang xem | Chật trên điện thoại, dễ đóng nhầm mất dữ liệu | Không chọn |
| C. Giữ một trang | Không phải sửa | Trang dài | Không chọn |

## Các bước

Thanh tiến độ: **Giỏ hàng → Giao hàng → Thanh toán → Chuyển khoản**.

| Bước | Đường dẫn | Nội dung | Nút chính |
|---|---|---|---|
| 1 | `/gio-hang` | Danh sách bó hoa: tăng/giảm, xóa | Tiếp tục |
| 2 | `/dat-hang/giao-hang` | Ngày, giờ, người nhận (chọn từ sổ nếu đã đăng nhập), địa chỉ, lời nhắn thiệp | Tiếp tục |
| 3 | `/dat-hang/thanh-toan` | Người đặt, ghi chú cho shop, cọc 30% hoặc trả đủ, xem lại phần giao hàng (có nút Sửa) | Đặt đơn |
| 4 | `/dat-hang/thanh-cong/:maDon` | Trang "sau khi đặt" đã thiết kế: thông tin chuyển khoản, đếm ngược | Xem đơn |

Bước 1–3 có khối tóm tắt: tiền hoa, phí giao, tổng. Bước 3 thêm số tiền
cần chuyển.

## Hành vi

-   Bấm được vào bước đã qua để quay lại, không nhảy tới bước chưa làm.
-   Quay lại hoặc tải lại trang không mất dữ liệu đã nhập (lưu tạm trên
    trình duyệt). Đặt đơn thành công thì xóa giỏ và dữ liệu tạm.
-   Vào thẳng bước sau khi bước trước còn thiếu thì chuyển về bước thiếu.
    Giỏ trống thì về bước 1.
-   Bước 2 kiểm tra khi bấm "Tiếp tục": đủ 24 giờ, trong khung giờ giao,
    ngày còn chỗ, từng sản phẩm còn trong giới hạn ngày.
-   Máy chủ kiểm tra lại khi bấm "Đặt đơn". Nếu không còn hợp lệ (ví dụ
    vừa hết chỗ) thì đưa về bước 2 kèm lý do, giữ nguyên dữ liệu.
-   Khách vãng lai đặt được; đăng nhập là tùy chọn.
-   Sau khi đăng nhập giữa chừng thì quay lại đúng bước đang làm.
-   Điện thoại: thanh tiến độ rút gọn thành "Bước 2/4 · Giao hàng".

## Để người lập trình quyết

Cách lưu dữ liệu tạm, cách chia component, và cách bảo vệ trang bước 4 để
người khác không xem được đơn chỉ bằng mã đơn.

## Việc cần làm sau khi duyệt

-   Stitch: tách màn "Giỏ hàng & Thanh toán" thành 3 màn, thêm thanh tiến độ
    cho cả màn "Trang sau khi đặt".
-   Plan triển khai phần đặt hàng viết sau plan nền (frontend và backend).
    Hai plan nền không đổi.
