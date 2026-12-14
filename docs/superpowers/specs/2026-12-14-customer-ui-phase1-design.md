# Thiết kế: giao diện khách hàng, đợt 1 (luồng mua hàng)

> Ngày: 14/12/2026 · Requirement: [overview.md](../../../overview.md) ·
> Công nghệ: [ui-tech-stack](2026-12-14-ui-tech-stack-design.md) ·
> Đặt hàng: [checkout-steps](2026-12-14-checkout-steps-design.md) ·
> Mockup chuẩn: [docs/UI/ban-cuoi](../../UI/ban-cuoi/)

## Mục đích

Dựng giao diện thật cho luồng mua hàng của khách, từ trang chủ đến trang
chuyển khoản, chạy được và bấm thử được khi backend chưa có.

**Thành công khi:** mở `npm run dev`, khách vãng lai chọn hoa, thêm vào
giỏ, chọn ngày giờ, điền thông tin, đặt đơn và thấy trang chuyển khoản;
giao diện giống mockup trên cả điện thoại và máy tính.

**Không làm trong đợt này:** đăng nhập, đăng ký, tài khoản, sổ người nhận,
chuông thông báo, tra cứu đơn, chi tiết đơn, toàn bộ `/admin`, gọi FastAPI
thật, preview link/SEO.

## Các hướng đã cân nhắc

| Hướng | Được | Mất | Kết quả |
|---|---|---|---|
| **A. UI trước, dữ liệu mẫu sau lớp API** | Thấy và thử giao diện sớm | Phải nối lại khi có backend | **Người dùng chọn** |
| B. Backend trước rồi nối UI | Dữ liệu thật ngay | Lâu mới thấy giao diện | Không chọn |

Phạm vi: người dùng chọn làm **luồng mua hàng** trước (không phải quản trị
hay tài khoản).

## Màn hình

| Đường dẫn | Màn | Mockup |
|---|---|---|
| `/` | Trang chủ | `Trang_chủ_Hanyun` |
| `/mau-hoa` | Danh sách: tìm, lọc, sắp xếp | `danh_s_ch_s_n_ph_m_hanyun` |
| `/mau-hoa/:slug` | Chi tiết sản phẩm | `Chi_tiết_sản_phẩm_Hanyun` |
| `/gio-hang` | Bước 1/4 | `gio_hang` |
| `/dat-hang/giao-hang` | Bước 2/4 | `giao_hang` |
| `/dat-hang/thanh-toan` | Bước 3/4 | `thanh_toan` |
| `/dat-hang/thanh-cong/:maDon` | Bước 4/4 | `trang_sau_khi_t_hanyun` |
| `/tra-cuu`, `/tai-khoan`, `/don-hang/:maDon` | Trang "Đang phát triển", có nút về trang chủ | |
| đường dẫn khác | Trang "Không tìm thấy" | |

Trang chủ, danh sách, chi tiết dùng header đầy đủ (menu, giỏ hàng có số
lượng) và footer. Bốn bước đặt hàng dùng header gọn và thanh tiến độ, như
mockup.

## Giao diện

-   Màu lấy từ cấu hình Tailwind trong mockup (hồng phấn, chữ nâu mận,
    nhấn `#A64F70`, nền `#FFF8FA`).
-   Font: Crimson Pro (tiêu đề), Commissioner (chữ thường), Source Code
    Pro (giá, mã đơn), đóng gói cùng ứng dụng, đủ bộ chữ tiếng Việt.
-   Icon dùng `lucide-react` đã có sẵn, thay cho Material Symbols.
-   Ảnh mẫu trích từ mockup.
-   Chỉ làm giao diện sáng.

## Dữ liệu mẫu

Mọi dữ liệu đi qua một lớp `api` trả về `Promise` và được màn hình đọc qua
TanStack Query. Khi có backend chỉ thay phần trong lớp này.

-   **Sản phẩm:** 6 mẫu như mockup danh sách, mỗi mẫu 3 kích thước có giá
    riêng; có danh mục, mô tả, loại hoa, ảnh, ngày tạo, số đã bán.
-   **Cửa hàng:** khung giờ giao 07:00–21:00, giờ làm việc 07:00–21:00,
    phí giao 30.000đ, hotline, địa chỉ, tài khoản ngân hàng **giả**, ghi
    rõ trên màn hình là dữ liệu mẫu, đừng chuyển tiền.
-   **Giới hạn ngày (để thử):** ngày thứ 3 kể từ hôm nay đã hết chỗ cho cả
    shop; mỗi sản phẩm tối đa 5 bó một ngày, riêng "Bó Mẫu Đơn & Hồng
    Ecuador" 2 bó.
-   **Đơn đã đặt:** lưu trong trình duyệt, chỉ xem lại được trên chính
    trình duyệt đó.

## Hành vi

**Danh sách**

-   Tìm theo tên, không phân biệt hoa thường và dấu ("hong" khớp "Hồng").
-   Lọc theo danh mục và 3 khoảng giá; giá dùng để lọc và sắp xếp là giá
    nhỏ nhất ("Từ …").
-   Sắp xếp: bán chạy (mặc định), mới nhất, giá tăng, giá giảm.
-   Bộ lọc nằm trên URL, nên bấm Back hoặc chia sẻ link vẫn giữ nguyên.
-   Không có kết quả thì hiện trạng thái trống và nút xóa bộ lọc.

**Chi tiết**

-   Chọn ảnh, chọn kích thước (giá đổi theo), chọn số lượng, thêm vào giỏ,
    hiện thông báo đã thêm.
-   Không tìm thấy sản phẩm thì hiện trang "Không tìm thấy".

**Yêu thích:** nút trái tim trên thẻ và trang chi tiết, lưu bằng module
`guestFavorites` đã có.

**Giỏ hàng:** chỉ lưu sản phẩm, kích thước, số lượng (1–99); giá luôn tra
theo dữ liệu hiện tại; mục không còn tồn tại bị bỏ. Giỏ còn sau khi đóng
trình duyệt. Giỏ trống hiện lời nhắn và nút đi chọn hoa.

**Đặt hàng** theo thiết kế checkout-steps:

-   Bước 2: ngày chọn bằng Calendar (ngày không thể đặt bị làm mờ, ngày
    hết chỗ có chú thích), giờ bằng ô nhập giờ. Bấm "Tiếp tục" kiểm tra:
    đủ 24 giờ, trong khung giờ giao, ngày còn chỗ, từng sản phẩm còn trong
    giới hạn (cộng mọi kích thước của cùng sản phẩm).
-   Bắt buộc: ngày, giờ, tên, số điện thoại, địa chỉ người nhận. Lời nhắn
    thiệp không bắt buộc, tối đa 300 ký tự.
-   Bước 3 bắt buộc: họ tên, số điện thoại, email người đặt; ghi chú không
    bắt buộc; mặc định chọn cọc 30%.
-   Số điện thoại: 10 số bắt đầu bằng 0, cho phép nhập có khoảng trắng.
-   Tiền cọc = 30% × (tiền hoa + phí giao), làm tròn đến đồng.
-   Dữ liệu nhập dở còn nguyên khi tải lại trang (lưu trong tab hiện tại).
-   Vào thẳng bước sau khi bước trước thiếu hoặc không còn hợp lệ thì về
    bước đó.
-   "Đặt đơn" kiểm tra lại toàn bộ; không hợp lệ thì về bước 2 kèm lý do,
    giữ dữ liệu. Bấm hai lần không tạo hai đơn.
-   Thành công: mã đơn dạng `HY` + năm tháng ngày + 2 số, xóa giỏ và dữ
    liệu tạm.
-   Bước 4: thông tin chuyển khoản, nút sao chép, hạn thanh toán đếm ngược
    theo 2 giờ làm việc. Quá hạn thì ẩn thông tin chuyển khoản và báo đơn
    đã hết hạn. Mã đơn không có trong trình duyệt thì hiện "Không tìm thấy".

**Điện thoại:** menu thu gọn, lưới sản phẩm 1–2 cột, thanh tiến độ rút gọn
"Bước 2/4 · Giao hàng", không có cuộn ngang ở bề rộng 360px.

**Lỗi và đang tải:** đang tải hiện "Đang tải…"; lỗi đọc dữ liệu hiện thông
báo và nút thử lại. `localStorage` hỏng hoặc bị chặn không làm trang crash.

## Ràng buộc

-   Mọi quy tắc thời gian tính theo `Asia/Ho_Chi_Minh`, dùng module
    `shared/time` đã có.
-   Trang khách không được kéo Ant Design vào bundle đầu vào.
-   Thư viện mới: React Hook Form, Zod, component Calendar của shadcn/ui,
    các gói font.
-   Kiểm tra ở frontend chỉ để hiển thị; backend sau này quyết định.

## Để người lập trình quyết

Cấu trúc thư mục, cách chia component, khóa lưu trữ trong trình duyệt, câu
chữ của thông báo lỗi.

## Theo dõi tiến độ

[docs/TIEN-DO.md](../../TIEN-DO.md) ghi trạng thái toàn dự án; từng bước
chi tiết đánh dấu trong plan.
