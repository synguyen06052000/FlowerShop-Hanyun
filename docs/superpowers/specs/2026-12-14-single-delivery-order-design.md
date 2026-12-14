# Thiết kế: một đơn = một lần giao (bỏ nhóm giao hàng)

> Ngày: 14/12/2026 · Thay thế các phần về nhóm giao hàng trong
> [overview.md](../../../overview.md)

## Mục đích và lý do

Phân nhóm giao hàng làm giỏ hàng, theo dõi đơn, trang quản trị và xử lý
tiền đều phức tạp. Chưa có code nào, nên đổi bây giờ tốn ít nhất.

**Mục tiêu:** đặt hoa đơn giản cho khách, vận hành đơn giản cho shop.
**Không làm:** nhiều địa chỉ, ngày hoặc người nhận trong một đơn.

## Các hướng đã cân nhắc

| Hướng | Được | Mất | Kết quả |
|---|---|---|---|
| **A. Một đơn một lần giao** | Đơn giản cả UI, code, vận hành | Gửi 2 nơi phải đặt 2 đơn, chuyển khoản 2 lần | **Người dùng chọn** |
| B. Một giỏ, tự tách nhiều đơn | Một lần đặt | Giỏ vẫn phải chia; một lần trả cho nhiều đơn rất rối | Không chọn |
| C. Giữ nhóm, ẩn mặc định | Khách thường thấy đơn giản | Code và vận hành vẫn phức tạp | Không chọn |

## Quy tắc mới

-   **Đơn hàng:** nhiều sản phẩm, nhiều số lượng, nhưng chỉ một ngày, một
    giờ, một địa chỉ, một người nhận, một lời nhắn thiệp.
-   **Giỏ hàng:** chỉ gồm sản phẩm, kích thước, số lượng (thêm/xóa/sửa).
    Ngày, giờ, người nhận chọn một lần ở bước thanh toán.
-   **Trạng thái:** mỗi đơn một trạng thái (Chờ xác nhận → Đã xác nhận →
    Đang chuẩn bị → Đang giao → Hoàn thành, hoặc Đã hủy). Shop được bỏ
    bước. Không còn trạng thái tổng và đề xuất tự động.
-   **Sửa/hủy:** hạn 24 giờ trước giờ giao của đơn. Hủy cả đơn, hoàn 100%
    khoản đã trả. **Câu 65 không còn áp dụng.**
-   **Sửa làm đổi giá:** giữ nguyên quy tắc (tăng thì trả thêm; giảm thì
    trừ vào phần còn lại hoặc shop hoàn thủ công).
-   **Phí giao:** một phí cho mỗi đơn, shop cấu hình; shop sửa được trên
    từng đơn.
-   **Giới hạn ngày:** đếm số **đơn** của ngày đó. Giới hạn từng sản phẩm
    theo ngày giữ nguyên.
-   **Doanh thu:** tính theo ngày giao của đơn đã Hoàn thành.
-   **Giữ nguyên:** sổ thanh toán, trạng thái thanh toán, tự hủy sau 2
    giờ làm việc, thông báo theo trạng thái, sổ người nhận.

## Tài liệu cần sửa sau khi duyệt

-   `overview.md`: mục 4, 5, 6, 7, 8, 9, 10, 12, 13.
-   Thiết kế backend: danh sách plan (bỏ "nhóm giao hàng").
-   Plan nền backend: Task 6 đổi `group_limit` / `default_group_limit`
    thành `order_limit` / `default_order_limit`.
-   Plan frontend: không đổi.
-   Stitch: Giỏ hàng, Trang sau khi đặt, Chi tiết đơn, Dashboard, Quản lý
    đơn, Lịch giao hàng, Cấu hình, Báo cáo.
