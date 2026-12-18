# Tiến độ dự án Flower Shop (Hanyun)

> Cập nhật: 18/12/2026. Sửa file này sau mỗi task; chi tiết từng bước nằm
> trong plan (checkbox).

## Tổng quan

| Phần | Trạng thái | Tài liệu |
|---|---|---|
| Requirement nghiệp vụ | Xong | [overview.md](../overview.md) |
| Thiết kế công nghệ frontend / backend | Xong | [specs](superpowers/specs/) |
| Mockup UI (18 màn) | Xong | [UI/ban-cuoi](UI/ban-cuoi/) |
| Nền frontend (6 task) | Xong, đã review (3 điểm nhỏ sửa ở task 1 đợt UI) | [plan](superpowers/plans/2026-12-14-frontend-foundation.md) |
| UI khách đợt 1: luồng mua hàng | Xong, tự review (chưa merge) | [spec](superpowers/specs/2026-12-14-customer-ui-phase1-design.md) · [plan](superpowers/plans/2026-12-14-customer-ui-phase1.md) |
| UI khách đợt 2: đăng nhập, tài khoản, tra cứu và chi tiết đơn | Xong, tự review (đã chạy thử thật, chưa push) | [spec](superpowers/specs/2026-12-15-customer-ui-phase2-design.md), [plan](superpowers/plans/2026-12-15-customer-ui-phase2.md) |
| UI quản trị (`/admin`) đợt 1: đơn hàng, sản phẩm, cấu hình | Xong, tự review (chưa merge) | [spec](superpowers/specs/2026-12-15-admin-ui-design.md) · [plan](superpowers/plans/2026-12-15-admin-ui.md) |
| Nền backend | Xong 8/8 task, đang review, nhánh `backend-foundation` | [plan](superpowers/plans/2026-12-14-backend-foundation.md) |
| Backend: sản phẩm và đơn hàng (phần A) | Xong, tự review (chưa merge) | [spec](superpowers/specs/2026-12-14-backend-design.md) |
| Backend 3B: sửa đơn, khôi phục đơn, sổ người nhận, gắn đơn vãng lai | Xong, tự review (nhánh `backend-orders-b`, chưa merge) | [spec](superpowers/specs/2026-12-18-backend-orders-b-design.md) · [plan](superpowers/plans/2026-12-18-backend-orders-b.md) |
| Backend 5: thông báo | Chưa lập plan | [spec](superpowers/specs/2026-12-14-backend-design.md) |

## UI khách đợt 1

| # | Task | Màn | Trạng thái |
|---|---|---|---|
| 1 | Rà phần nền, theme, khung trang, route | header, footer | Xong |
| 2 | Dữ liệu mẫu và kho lưu trữ | | Xong |
| 3 | Yêu thích, trang chủ | `/` | Xong |
| 4 | Danh sách sản phẩm | `/mau-hoa` | Xong |
| 5 | Giỏ hàng (dữ liệu), chi tiết | `/mau-hoa/:slug` | Xong |
| 6 | Bước 1: giỏ hàng | `/gio-hang` | Xong |
| 7 | Bước 2: giao hàng | `/dat-hang/giao-hang` | Xong |
| 8 | Bước 3: thanh toán, đặt đơn | `/dat-hang/thanh-toan` | Xong |
| 9 | Bước 4: chuyển khoản | `/dat-hang/thanh-cong/:maDon` | Xong |
| 10 | Kiểm tra trên trình duyệt | tất cả | Xong |

## Nền backend

| # | Task | Nội dung | Trạng thái |
|---|---|---|---|
| 1 | Dự án, cấu hình | `/health`, CORS | Xong |
| 2 | Database | SQLAlchemy, Alembic, fixture test | Xong (chưa tạo database trên PostgreSQL của máy, xem "Việc cần người dùng") |
| 3 | Quy tắc thời gian | 24 giờ, khung giờ giao, hạn thanh toán | Xong |
| 4 | Tài khoản khách | đăng ký, đăng nhập, đăng xuất, hồ sơ, đổi mật khẩu | Xong |
| 5 | Admin | phân quyền, lệnh `create-admin` | Xong |
| 6 | Cấu hình shop | khung giờ, giới hạn đơn theo ngày | Xong |
| 7 | Khôi phục mật khẩu | link một lần qua email | Xong |
| 8 | Đăng nhập Google | `/auth/google/*` | Xong |

### Việc cần người dùng

Backend mới được test trên một cụm PostgreSQL tạm, nay đã tắt. Để chạy trên máy:

1. Mở PowerShell quyền Administrator: `Start-Service postgresql-x64-17`.
2. Tạo role và hai database theo Task 2, Step 1 của
   [plan](superpowers/plans/2026-12-14-backend-foundation.md).
3. Trong `backend/.env`: thay `<mật khẩu>` trong `DATABASE_URL` và
   `TEST_DATABASE_URL` bằng mật khẩu vừa đặt.
4. Trong `backend/`: `uv run alembic upgrade head`, rồi `uv run pytest`.
5. Tạo admin: `uv run python -m app.cli create-admin --email ... --full-name "..."`.
6. Nạp 6 mẫu dùng thử: `uv run python -m app.cli seed-sample`.
   Chạy backend: `uv run uvicorn app.main:app --port 8000`; giao diện:
   `npm run dev` trong `frontend/`.
7. Muốn gửi thư và đăng nhập Google thật: điền `SMTP_*`, `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET` trong `.env`; redirect URI khai ở Google là
   `http://localhost:8000/auth/google/callback`.

8. **Trước khi nhận đơn:** nhập tài khoản ngân hàng của tiệm bằng
   `PUT /admin/shop/settings` (đăng nhập admin; thử tại
   `http://localhost:8000/docs`, phải gửi đủ mọi trường). Chưa có tài khoản thì
   API từ chối mọi đơn. Nay làm được ngay trong `/admin/cau-hinh`.

## Backend sản phẩm

Nhánh `backend-catalog`.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Danh mục | Xong |
| 2 | Sản phẩm, 3 kích thước (quản trị) | Xong |
| 3 | Danh sách và chi tiết cho khách | Xong |
| 4 | Ảnh sản phẩm | Xong |
| 5 | Giới hạn mỗi mẫu theo ngày | Xong |
| 6 | Yêu thích | Xong |

## Backend đơn hàng (phần A)

Nhánh `backend-orders`.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Phí giao, tài khoản ngân hàng | Xong |
| 2 | Đặt đơn | Xong |
| 3 | Giới hạn theo ngày | Xong |
| 4 | Tra cứu, lịch sử, hủy đơn | Xong |
| 5 | Admin xử lý đơn | Xong |
| 6 | Tự hủy đơn quá hạn | Xong |

## Nối giao diện vào đơn hàng

Nhánh `frontend-orders-api` ([spec](superpowers/specs/2026-12-15-connect-orders-design.md) · [plan](superpowers/plans/2026-12-15-connect-orders.md)).

| # | Task | Trạng thái |
|---|---|---|
| 1 | Cấu hình tiệm và ngày hết chỗ từ API | Xong |
| 2 | Gửi và đọc đơn qua API | Xong |
| 3 | Trang thanh toán và chuyển khoản dùng đơn thật | Xong |
| 4 | Chạy thử thật và tài liệu | Xong |

## UI quản trị đợt 1

Xong, tự review (chưa merge) ([spec](superpowers/specs/2026-12-15-admin-ui-design.md) · [plan](superpowers/plans/2026-12-15-admin-ui.md)). Nhánh `frontend-admin`.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Nền quản trị và đăng nhập | Xong |
| 2 | Quản lý đơn hàng | Xong |
| 3 | Sản phẩm, danh mục, ảnh, giới hạn theo ngày | Xong |
| 4 | Cấu hình tiệm và ngày ghi đè | Xong |
| 5 | Chạy thử thật và tài liệu | Xong |

## UI khách đợt 2

Tra cứu và hủy đơn, đăng nhập, tài khoản. Backend đã đủ API; sổ người nhận và sửa đơn chưa làm vì backend chưa có.

| # | Task | Màn | Trạng thái |
|---|---|---|---|
| 1 | Nền xác thực dùng chung, header | header | Xong |
| 2 | Tra cứu đơn | `/tra-cuu` | Xong |
| 3 | Chi tiết và hủy đơn | `/don-hang/:token` | Xong |
| 4 | Đăng nhập, đăng ký, quên mật khẩu | `/dang-nhap` | Xong |
| 5 | Đặt lại mật khẩu | `/dat-lai-mat-khau` | Xong |
| 6 | Tài khoản | `/tai-khoan` | Xong |
| 7 | Chạy thử thật và tài liệu | tất cả | Xong |

Việc để lại sau đợt 2: yêu thích chưa đồng bộ hai chiều với tài khoản (đăng nhập chỉ sao lên server, giao diện vẫn đọc từ máy); chưa có sổ người nhận, sửa đơn; chưa thử đăng nhập Google thật (không có khóa trên máy); email đặt lại mật khẩu chưa thử gửi thật (chạy thử bằng token tạo trực tiếp).

## Backend sổ thanh toán

Spec: [backend-payments-design](superpowers/specs/2026-12-15-backend-payments-design.md). Chỉ có API; giao diện làm ở đợt frontend sau.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Bảng sổ và hàm tính | Xong |
| 2 | Ghi thu/hoàn, tự xác nhận | Xong |
| 3 | Tóm tắt thanh toán trong đơn | Xong |
| 4 | Chạy thử thật và tài liệu | Xong |

Việc để lại: giao diện admin cho sổ (ghi thu/hoàn, xem sổ), giao diện khách hiển thị đã thu/còn lại, cờ "ghi nhầm" cho dòng sổ, báo cáo dùng sổ (Backend 6), danh sách đơn lọc theo trạng thái thanh toán, đơn cũ trước khi có sổ (xác nhận thủ công) vẫn hiện "chưa thanh toán".

## Giao diện admin cho sổ thanh toán

Spec: [admin-payments-ui-design](superpowers/specs/2026-12-15-admin-payments-ui-design.md).

| # | Task | Trạng thái |
|---|---|---|
| 1 | Dữ liệu `payment` và cột "Thanh toán" | Xong |
| 2 | Phần "Thanh toán" trong ngăn chi tiết | Xong |
| 3 | Form ghi thu/hoàn | Xong |
| 4 | Chạy thử thật và tài liệu | Xong |

Việc để lại: ghi nhầm vẫn chỉ sửa được bằng dòng hoàn đối ứng; chưa lọc danh sách theo trạng thái thanh toán; chưa có trang "Thanh toán" riêng (chờ Dashboard/báo cáo); khách chưa thấy số đã thu trên giao diện của mình; cột "Người ghi" chỉ phân biệt "Bạn" với "Quản trị viên #mã" vì backend chưa trả tên người ghi; so với mockup còn thiếu bộ lọc "Thanh toán" ở danh sách và dấu +/− trước số tiền trong sổ.

## Backend báo cáo

Nhánh `backend-reports`. Spec: [backend-reports-design](superpowers/specs/2026-12-15-backend-reports-design.md). Chỉ có API; giao diện làm ở đợt frontend sau.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Lọc đơn theo khoảng ngày giao | Xong |
| 2 | Hàm kỳ, còn phải thu, chỉ mục | Xong |
| 3 | Báo cáo doanh thu và dòng tiền | Xong |
| 4 | Sản phẩm bán chạy | Xong |
| 5 | Dashboard | Xong |
| 6 | Chạy thử thật và tài liệu | Xong |

Việc để lại: giao diện Dashboard và Báo cáo; "% đúng giờ" của mockup (chưa lưu giờ giao thực tế); báo cáo theo khách hàng; xuất file; trang Khách hàng.

## Giao diện Dashboard và Báo cáo

Nhánh `frontend-reports`.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Bán chạy nhận khoảng dài như báo cáo năm (backend) | Xong |
| 2 | API, định dạng gọn, biểu đồ cột | Xong |
| 3 | Dashboard (`/admin/dashboard`) | Xong |
| 4 | Báo cáo (`/admin/bao-cao`) | Xong |
| 5 | Chạy thử thật và tài liệu | Xong |

Việc để lại: lịch giao hàng (API đã lọc được theo khoảng ngày giao), trang Khách hàng, trang Thanh toán, xuất file, "% đúng giờ".

## Đối chiếu giao diện với mockup

Nhánh `ui-fidelity` ([plan](superpowers/plans/2026-12-16-ui-fidelity.md)). So ảnh chụp 1280px của app với `docs/UI/ban-cuoi`.

| # | Task | Trạng thái |
|---|---|---|
| 1 | Theme và khung quản trị | Xong |
| 2 | Dashboard | Xong |
| 3 | Đơn hàng: tìm kiếm, lọc thanh toán | Xong |
| 4 | Sản phẩm & Danh mục một trang | Xong |
| 5 | Cấu hình hai cột, danh sách ngày chỉnh riêng | Xong |
| 6 | Lịch giao hàng ngày/tuần/tháng | Xong |
| 7 | Khách hàng (API và trang) | Xong |
| 8 | Chi tiết đơn phía khách | Xong |
| 9 | Tài khoản | Xong |
| 10 | Đăng nhập, tra cứu, danh sách mẫu hoa | Xong |
| 11 | Thanh toán, sau đặt đơn (đã khớp sẵn) và tài liệu | Xong |

Còn khác mockup vì backend chưa có: sổ người nhận, sửa đơn, khôi phục đơn, chuông thông báo và
"Không gửi thông báo lần này", thông tin tiệm và nội dung chính sách chỉnh được, danh sách giao dịch
ở trang đơn của khách, "Ghi nhớ đăng nhập".

Khác có chủ ý: chi tiết đơn của admin mở bằng ngăn kéo (mockup đặt dưới bảng); tra cứu vào thẳng
trang đơn (mockup hiện thẻ kết quả trước); ô ngày dùng lịch của trình duyệt.

Quy ước mới: đơn "nguy cơ trễ" là đơn chưa hoàn thành còn dưới 2 giờ đến giờ giao hoặc đã quá giờ
(đang giao thì chỉ tính khi quá giờ). "Tổng chi tiêu" của khách là tổng giá trị các đơn chưa hủy.
"Thành viên" là email người đặt trùng một tài khoản khách.

## Backend 3B: sửa đơn, khôi phục đơn, sổ người nhận, gắn đơn

Nhánh `backend-orders-b`. Chỉ có API; giao diện nối vào ở đợt frontend sau.

| # | Task | Trạng thái |
|---|---|---|
| 1 | `refund_due` cho đơn khách trả dư (cả Dashboard) | Xong |
| 2 | Cột `edited_at`, bảng `recipients`, migration `0013` | Xong |
| 3 | Đếm chỗ có thể bỏ qua một đơn | Xong |
| 4 | Khách sửa đơn `PUT /orders/by-token/{token}` | Xong |
| 5 | Admin khôi phục đơn tự hủy `POST /admin/orders/{id}/restore` | Xong |
| 6 | Sổ người nhận `/me/recipients` | Xong |
| 7 | Gắn đơn: `POST /me/orders/claim` và tự động khi đăng nhập Google | Xong |
| 8 | Chạy thử thật và tài liệu | Xong |

Việc để lại: giao diện nối vào sửa đơn, khôi phục, sổ người nhận, gắn đơn (và hiện `refund_due` cho đơn còn sống); tự gắn đơn cho đăng ký thường chờ xác thực email; giá tăng khi sửa thì khách chuyển thêm rồi shop ghi thu thủ công; đơn đã xác nhận mà sửa tăng giá vẫn giữ trạng thái "Đã xác nhận" dù số đã thu có thể dưới mức cọc mới (trạng thái thanh toán hiện đúng "chưa thanh toán" hoặc "đã đặt cọc" theo sổ).

## Các plan sắp tới

| Thứ tự | Plan | Trạng thái |
|---|---|---|
| Backend 2 | Sản phẩm, kích thước, ảnh, danh mục, giới hạn/ngày, yêu thích | Xong, tự review (chưa merge) ([spec](superpowers/specs/2026-12-15-backend-catalog-design.md) · [plan](superpowers/plans/2026-12-15-backend-catalog.md)) |
| Backend 3A | Đặt đơn, giới hạn ngày, tự hủy, tra cứu, khách hủy, admin xử lý | Xong, tự review (chưa merge) ([spec](superpowers/specs/2026-12-15-backend-orders-design.md) · [plan](superpowers/plans/2026-12-15-backend-orders-a.md)) |
| Backend 3B | Khách sửa đơn, khôi phục đơn, sổ người nhận, gắn đơn Guest | Xong, tự review, đã chạy thử thật (chưa merge) ([spec](superpowers/specs/2026-12-18-backend-orders-b-design.md) · [plan](superpowers/plans/2026-12-18-backend-orders-b.md)) |
| Backend 4 | Sổ thanh toán, trạng thái thanh toán | Xong, tự review, đã chạy thử thật ([plan](superpowers/plans/2026-12-15-backend-payments.md)) |
| Backend 5 | Thông báo: email, Zalo OA, web | Chưa lập |
| Backend 6 | Báo cáo và Dashboard (chỉ API) | Xong, tự review, đã chạy thử thật ([spec](superpowers/specs/2026-12-15-backend-reports-design.md) · [plan](superpowers/plans/2026-12-15-backend-reports.md)) |
| Frontend | Nối giao diện khách vào API sản phẩm | Xong, tự review (chưa merge) ([plan](superpowers/plans/2026-12-15-connect-catalog.md)) |
| Frontend | Nối giao diện khách vào API đơn hàng | Xong, tự review (chưa merge) ([plan](superpowers/plans/2026-12-15-connect-orders.md)) |
| Frontend | Giao diện admin cho sổ thanh toán | Xong, tự review, đã chạy thử thật ([plan](superpowers/plans/2026-12-15-admin-payments-ui.md)) |
| Frontend | UI quản trị đợt 1 | Xong, tự review (chưa merge) ([plan](superpowers/plans/2026-12-15-admin-ui.md)) |
| Frontend | UI khách đợt 2 | Xong, tự review ([plan](superpowers/plans/2026-12-15-customer-ui-phase2.md)) |
| Frontend | Dashboard và báo cáo (quản trị) | Xong, tự review, đã chạy thử thật ([spec](superpowers/specs/2026-12-16-admin-reports-ui-design.md) · [plan](superpowers/plans/2026-12-16-admin-reports-ui.md)) |

## Nhật ký

- 18/12/2026: xong backend 3B (8 task, backend 393 test, `alembic check` sạch). Chạy thử thật với
  server và PostgreSQL tạm: đặt đơn, sửa (tổng 680.000 lên 950.000, cọc tính lại 285.000), sửa với
  giá cũ bị 409, đơn quá hạn tự hủy rồi khôi phục về "Chờ xác nhận", khôi phục lần hai bị từ chối,
  thêm người nhận, khách gắn đơn bằng mã đơn và email. Tự review, không có lỗi Critical/Important.
  Còn để lại:
  - sửa đơn: khóa hai ngày giao theo thứ tự tăng dần; mẫu đã ẩn chỉ giữ hoặc giảm số lượng và
    không bị kiểm tra giới hạn mẫu.
  - khôi phục đơn yêu cầu giờ giao còn ở tương lai, không đòi 24 giờ.
  - `refund_due` nay có cả với đơn còn sống đã trả dư; giao diện admin và khách chưa hiển thị.
- 16/12/2026: xong đối chiếu giao diện với mockup (11 task, backend 331 test, frontend 297 test,
  build, `check:split` và `alembic check` đạt). Chạy thử thật trên Edge ở 1280px, **chưa kiểm ở màn
  hẹp**. Tự review, sửa 1 lỗi: ô giới hạn ở Cấu hình lưu hỏng thì không gửi lại được. Còn để lại:
  - đổi trạng thái đơn ở trang Khách hàng chưa làm mới cột "Tổng chi tiêu" ngay.
  - ở trang Cấu hình, nhấn Enter trong các ô chung không còn lưu; dùng nút "Lưu thay đổi".
  - yêu thích ở trang Tài khoản vẫn đọc từ máy đang dùng, chưa lấy từ tài khoản.
- 16/12/2026: xong giao diện Dashboard và Báo cáo (frontend 278 test, backend 322 test,
  build và `check:split` đạt). Chạy thử thật trên Edge ở 1280px và 820px; sửa bảng đối
  chiếu bị cắt cột và bỏ component `List` đã lỗi thời của antd.
- 14/12/2026: viết spec và plan cho UI khách đợt 1.
- 14/12/2026: review nền frontend (`a5cdd63..57bace5`): 42 test, build và kiểm tra tách admin đạt; không có lỗi Critical/Important, 7 điểm Minor:
  - sửa ở task 1: hai bản `@ant-design/cssinjs`; chưa có màn báo lỗi route; kiểm tra tách admin chưa bắt được import `antd` trực tiếp.
  - task 10: README còn là mẫu của Vite.
  - để khi làm đăng nhập: gộp yêu thích chỉ gọi một lần, backend gộp idempotent.
  - để khi nối API thật: bỏ dấu `/` cuối `VITE_API_BASE_URL`, không âm thầm dùng `localhost:8000` ở bản build.
  - không sửa: `isWithinHours` bỏ qua giây.
- 15/12/2026: xong task 7–10 (giao hàng, thanh toán, chuyển khoản, kiểm tra trên trình duyệt
  1280px và 360px). 120 test, build, check:split đạt. Review cuối là tự review.
  Còn để lại (nhỏ):
  - danh sách sản phẩm 3 cột theo plan, mockup vẽ 4 cột.
  - chunk chính khoảng 740 kB, Vite cảnh báo; chưa tách theo route.
- 15/12/2026: sửa 8 điểm từ `/code-review`: phím mũi tên trong lịch; trang mới
  bắt đầu từ đầu trang; lỗi lịch và lý do trả đơn không còn đọng lại; menu di
  động tự đóng; cảnh báo vượt giới hạn bó ở giỏ hàng; báo đúng khi giỏ đã
  đầy 99; bỏ ngày giờ nháp sai dạng.
- 15/12/2026: bắt đầu nền backend; xong task 1–5 (37 test đạt).
- 15/12/2026: xong nền backend (task 1–8, 77 test đạt). Tự review, sửa 1 lỗi:
  SMTP không kiểm tra chứng chỉ máy chủ. Còn để lại:
  - **cần quyết định trước khi mở cho khách:** đăng ký không xác thực email, nên
    người lạ có thể đăng ký trước bằng email của khách; khi khách đăng nhập Google
    sẽ vào đúng tài khoản đó và người lạ vẫn biết mật khẩu.
  - chưa giới hạn số lần đăng nhập và yêu cầu đặt lại mật khẩu.
  - `SESSION_SECRET` để trống vẫn chạy; ký tự NUL trong email/tên gây lỗi 500;
    phiên hết hạn chưa được dọn.
  - Authlib cảnh báo nên chuyển sang `httpx2`.
  - frontend chưa có trang `/dat-lai-mat-khau` và `/dang-nhap` (UI khách đợt 2).
- 15/12/2026: xong backend sản phẩm (6 task, 153 test đạt). Tự review, sửa 1 lỗi:
  `MEDIA_DIR=` để trống làm `/media` phát cả `backend/.env`. Còn để lại:
  - `PUT /admin/products/{id}` không gửi `is_active` sẽ hiện lại mẫu đang ẩn
    (trang quản trị phải luôn gửi).
  - ảnh chưa được thu nhỏ; FastAPI nhận hết file tải lên trước khi kiểm tra
    quyền, cần giới hạn kích thước ở reverse proxy khi triển khai.
- 15/12/2026: sửa 4 lỗi từ `/code-review` (sửa mẫu làm hiện lại, tải ảnh song
  song vượt 8, `/media` phát cả `MEDIA_DIR`, tạo trùng gây lỗi 500) và lỗi in
  tiếng Việt của lệnh CLI. Nối trang khách vào API sản phẩm; thêm lệnh
  `seed-sample`; chạy thử trên trình duyệt 1280px và 360px. Còn để lại:
  - (đã nối ở đợt sau) đơn hàng, ngày hết chỗ, giờ giao, phí giao, ngân hàng.
  - yêu thích chưa đồng bộ lên tài khoản (chưa có màn đăng nhập).
  - tải file rất lớn khi chưa đăng nhập: chặn ở reverse proxy khi triển khai.
- 15/12/2026: xong backend đơn hàng phần A (6 task, 246 test đạt; chạy thử server
  thật thấy đơn quá hạn tự hủy). Tự review, sửa 1 lỗi: đơn giá trị trên 2,1 tỷ
  gây lỗi 500. Còn để lại:
  - giao diện khách chưa gửi đơn lên API (vẫn là đơn mẫu trong trình duyệt).
  - chưa giới hạn tần suất đặt và tra cứu đơn: người phá có thể đặt đơn ảo giữ
    hết chỗ một ngày trong 2 giờ làm việc; chặn ở reverse proxy khi triển khai.
  - đơn quá hạn còn hiện "Chờ xác nhận" tối đa 1 phút, tới lần quét kế tiếp.
  - admin ẩn mẫu đúng lúc khách đang đặt mẫu đó có thể gây lỗi 500.
  - `/me/orders` chưa phân trang.
- 15/12/2026: nối giao diện khách vào API đơn hàng (4 task, 155 test, `check:split`
  đạt). Chạy thử thật với backend và PostgreSQL tạm: đặt một đơn, bấm đúp vẫn ra
  một đơn, trang chuyển khoản hiển thị ngân hàng thật ở 1280px và 360px. Còn để lại:
  - khách rời trang chuyển khoản thì chưa có chỗ xem lại đơn (cần UI khách đợt 2:
    tra cứu, chi tiết đơn, hủy đơn); nút "Xem chi tiết" còn dẫn tới trang "sắp có".
  - hotline, email, địa chỉ tiệm vẫn là hằng số trong giao diện.
  - lịch chỉ chặn ngày hết chỗ trong 1 năm tới; backend vẫn là nơi quyết định.
- 15/12/2026: xong backend báo cáo và Dashboard (6 task, 321 test đạt). Chạy thử thật với
  server và PostgreSQL tạm: 5 đơn mẫu (thu cọc, thu đủ, hoàn thành, hủy có hoàn một phần), mọi
  con số của `/admin/dashboard`, `/admin/reports/summary`, `/admin/reports/top-products` khớp tính
  tay (tự review sửa 1 lỗi: ngày `9999-12-31` làm lỗi 500, nay chỉ nhận năm 2000–2999); truy vấn dòng tiền dùng chỉ mục `recorded_at` với 30.000 dòng sổ. Còn để lại:
  - doanh thu tính theo `delivery_date` nên đơn đã hoàn thành rồi bị đổi ngày giao sẽ chuyển kỳ.
  - báo cáo theo ngày chỉ tới 366 ngày, theo tháng 60, theo năm 20 (cố ý, tránh truy vấn nặng).
- 15/12/2026: xong UI quản trị đợt 1 (5 task, 186 test, `check:split` đạt). Chạy thử
  thật với backend và PostgreSQL tạm: đăng nhập admin, nhập ngân hàng, thêm danh mục,
  thêm mẫu có ảnh (ảnh hiện đúng), khách đặt đơn, chủ tiệm xác nhận rồi hoàn thành,
  lịch sử ghi đúng người thực hiện; menu tự thu gọn ở 820px. Còn để lại:
  - Dashboard, báo cáo, khách hàng, xác nhận thanh toán, thông báo, Calendar giao hàng
    (cần backend; Calendar cần lọc đơn theo khoảng ngày).
  - chưa thấy được danh sách ngày đặc biệt đã đặt: backend chỉ trả giá trị của một
    ngày được hỏi, chưa có danh sách.
  - ảnh sản phẩm chưa đổi được thứ tự (backend có sẵn `PUT .../images/order`).
  - chưa có phân biệt "Không gửi thông báo lần này" khi đổi trạng thái (chờ plan thông báo).
