# UI khách đợt 2: tra cứu, chi tiết và hủy đơn, đăng nhập, tài khoản

Ngày: 2026-12-15. Trạng thái: chờ duyệt. Plan: [customer-ui-phase2](../plans/2026-12-15-customer-ui-phase2.md).

## Vì sao làm

Hiện khách đặt xong chỉ xem được đơn ở trang "thành công". Rời trang là mất đường vào đơn: các route `/tra-cuu`, `/tai-khoan`, `/don-hang/:maDon` vẫn là "Sắp có", chưa có đăng nhập. Backend đã đủ API cho phần này, nên đợt này chỉ làm giao diện.

## Mục tiêu

1. Khách không tài khoản tra cứu đơn bằng mã đơn + SĐT/email, xem chi tiết, theo dõi tiến độ, hủy đơn khi còn được hủy.
2. Khách đăng ký, đăng nhập (email, Google), quên/đặt lại mật khẩu, đăng xuất.
3. Khách đăng nhập xem hồ sơ, sửa họ tên/SĐT, đổi mật khẩu, xem lịch sử đơn, đồng bộ yêu thích.
4. Header phản ánh trạng thái đăng nhập; trang thành công dẫn được sang chi tiết đơn.

## Không làm (và lý do)

| Mục trong mockup | Lý do |
|---|---|
| Sổ người nhận | Backend chưa có (Backend 3B) |
| Sửa đơn, "chênh lệch cần chuyển khoản bổ sung" | Backend chưa có (3B / Backend 4) |
| Chuông thông báo, giỏ hàng số lượng "2" trên header mẫu | Thuộc Backend 5 |
| "Ghi nhớ đăng nhập" | Backend chỉ có một loại phiên |
| Tab đăng nhập quản trị trong trang `/dang-nhap` | Đã có `/admin/dang-nhap` |
| Đổi email | `PATCH /auth/me` chỉ nhận họ tên, SĐT |

Mockup có phần này thì trang thật bỏ qua, không dựng nút giả.

## Cách làm (đã cân nhắc)

- **A. Dùng chung dữ liệu qua TanStack Query, một hook `useCurrentUser`** (chọn): `GET /auth/me` là nguồn sự thật; 401 = khách. Giống cách admin đã làm, ít trạng thái thừa.
- B. Lưu user trong context/localStorage: dễ lệch phiên cookie. Bỏ.
- Hiển thị chi tiết đơn là một component dùng chung cho `/don-hang/:token` (tra cứu & từ tài khoản) và có thể tái dùng ở trang thành công sau này.

## Thiết kế

### Route

| Route | Trang | Dữ liệu |
|---|---|---|
| `/tra-cuu` | Form mã đơn + liên hệ | `POST /orders/lookup` → chuyển sang `/don-hang/{token}` |
| `/don-hang/:token` | Chi tiết đơn | `GET /orders/by-token/{token}`; hủy: `POST …/cancel` |
| `/dang-nhap` | 3 tab: Đăng nhập, Tạo tài khoản, Quên mật khẩu | `/auth/login`, `/auth/register`, `/auth/password-reset/request`, Google |
| `/dat-lai-mat-khau?token=` | Mật khẩu mới | `POST /auth/password-reset/confirm` |
| `/tai-khoan` | Hồ sơ, đổi mật khẩu, lịch sử đơn | `/auth/me`, `/auth/me/password`, `/me/orders` |

Tham số route đổi từ `:maDon` sang `:token` (đúng với trang thành công, cùng cách dùng token làm khóa).

### Quy tắc

- **Chi tiết đơn**: hiển thị mã, trạng thái, người đặt, giao hàng, dòng hàng, tổng/cọc, dòng thời gian (`timeline`). Khi đơn còn chờ thanh toán (`status = cho_xac_nhan`, chưa quá `payment_deadline`) hiện thông tin chuyển khoản như trang thành công. Nút "Hủy đơn" chỉ hiện khi `can_cancel`; bấm → hộp xác nhận → hủy. Lỗi 409 hiện đúng thông báo của backend ("Đã quá hạn hủy đơn (trước giờ giao ít nhất 24 giờ).", "Đơn này không hủy được nữa.") và tải lại đơn.
- **Tra cứu**: sai mã/liên hệ → một thông báo chung ("Không tìm thấy đơn…"), không tiết lộ cái nào sai. Bỏ khoảng trắng đầu/cuối. Mã đơn không phân biệt hoa thường và chấp nhận có/không có `#`.
- **Đăng nhập**: thành công → về trang `returnTo` (nội bộ, bắt đầu bằng `/`, không `//`), mặc định `/tai-khoan`. Google đi qua `startGoogleLogin`. `?loi=google` hiện lỗi. Đăng ký yêu cầu họ tên, SĐT, email, mật khẩu ≥ 8 ký tự (khớp backend `RegisterIn`).
- **Quên mật khẩu**: luôn báo "nếu email tồn tại thì đã gửi liên kết" (không lộ email có/không). Đặt lại: hai ô phải khớp; token sai/hết hạn → lỗi từ backend + link xin lại.
- **Tài khoản**: chưa đăng nhập → chuyển `/dang-nhap?returnTo=/tai-khoan`. Lịch sử đơn mới nhất trước, mỗi dòng liên kết sang `/don-hang/{token}`. Tài khoản Google (không có mật khẩu) đổi mật khẩu sẽ nhận lỗi 400 từ backend: hiển thị lỗi, không ẩn form.
- **Yêu thích**: ngay sau đăng nhập/đăng ký gọi `POST /favorites/merge` với yêu thích khách đang giữ, rồi dùng danh sách server (xem `useFavorites`).
- **Header**: khách thấy "Đăng nhập"; đã đăng nhập thấy tên + "Đăng xuất". Đăng xuất xóa cache dữ liệu người dùng (me, đơn của tôi, yêu thích server).
- Đơn đã đăng nhập vẫn mở được bằng token trên link (không cần cookie).

## Việc để lại

Sổ người nhận, sửa đơn, thông báo, rate limit tra cứu (backend), xác minh email khi đăng ký, phân trang `/me/orders`.

## Kiểm chứng

Test từng trang với `fakeApi`; chạy trình duyệt thật: đặt đơn khách → tra cứu → hủy; đăng ký → xem tài khoản → đăng xuất → đăng nhập lại; Google chỉ kiểm tra tạo đúng URL (không có khóa Google trên máy).
