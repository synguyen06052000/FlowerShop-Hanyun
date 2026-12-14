# Thiết kế: backend sản phẩm (plan backend số 2)

> Ngày: 15/12/2026 · Requirement: [overview.md](../../../overview.md) mục 3–5 ·
> Nền: [backend-design](2026-12-14-backend-design.md)

## Mục đích

Backend giữ danh sách hoa thật để giao diện thay dữ liệu mẫu, và để phần đơn
hàng (plan 3) có giá và giới hạn mà kiểm tra.

**Phạm vi:** sản phẩm, 3 kích thước, ảnh, danh mục, giới hạn mỗi mẫu theo
ngày, yêu thích. Chỉ backend; nối giao diện và trang quản trị ở plan khác.

## Các hướng đã cân nhắc

| Chủ đề | Chọn | Không chọn và lý do |
|---|---|---|
| Giới hạn mỗi mẫu | Con số mặc định + chỉnh riêng từng ngày (**người dùng chọn**) | Một số cho mọi ngày: dịp lễ phải sửa rồi nhớ sửa lại |
| Kích thước | 3 cỡ cố định Nhỏ, Vừa, Lớn (**người dùng chọn**) | Shop tự đặt tên cỡ: không cần |
| Danh sách cho khách | Trả toàn bộ mẫu đang bán, giao diện tự lọc và sắp xếp | Lọc, phân trang ở máy chủ: một shop có ít mẫu |

## Quy tắc đã chốt

-   **Kích thước:** mã `nho`, `vua`, `lon`, tên cố định "Size Nhỏ", "Size
    Vừa", "Size Lớn". Mỗi mẫu có 1–3 cỡ, không trùng; mỗi cỡ có giá (đồng,
    số nguyên dương) và mô tả ngắn (ví dụ "15 cành • Cao ~40cm").
-   **Sản phẩm:** tên, mô tả, loại hoa, nhiều danh mục, đang bán hoặc ẩn.
    Không xóa, chỉ ẩn. Đường dẫn (slug) sinh từ tên khi tạo và không đổi khi
    đổi tên.
-   **Danh mục:** shop tạo, sửa, ẩn. Còn sản phẩm thì không xóa được.
-   **Ảnh:** JPG, PNG, WebP, tối đa 5 MB, tối đa 8 ảnh một mẫu, lưu trên đĩa
    máy chủ sau một lớp lưu trữ riêng; sắp được thứ tự. Chưa thu nhỏ ảnh.
-   **Giới hạn mỗi mẫu:** số bó tối đa một ngày, cộng mọi cỡ. Mặc định theo
    mẫu, ghi đè theo ngày; 0 nghĩa là ngày đó không nhận mẫu này.
-   **Bán chạy:** `sold_count` trả 0 cho đến plan đơn hàng.
-   **Yêu thích:** lưu theo tài khoản; gộp danh sách lúc chưa đăng nhập, gộp
    lặp lại không tạo trùng, bỏ qua mã không tồn tại.
-   **Sản phẩm ẩn:** khách không thấy, kể cả trong yêu thích; dữ liệu yêu
    thích vẫn giữ để hiện lại khi bán lại.

## Để người lập trình quyết

Cấu trúc bảng, đường dẫn API, cách đặt tên file ảnh.
