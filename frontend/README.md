# Tiệm hoa Hanyun — frontend

React 19, React Router 7, TanStack Query, Tailwind v4 + shadcn/ui cho trang
khách; Ant Design cho `/admin`. Test bằng Vitest + Testing Library.

## Chạy

```bash
npm install
npm run dev          # http://localhost:5173
```

| Lệnh | Việc |
|---|---|
| `npm test` | Chạy toàn bộ test (đặt `TZ=America/New_York` để bắt lỗi múi giờ) |
| `npm run build` | Kiểm kiểu và build |
| `npm run lint` | Oxlint |
| `npm run check:split` | Trang khách không được kéo Ant Design vào bundle đầu |

Biến môi trường: `VITE_API_BASE_URL` (mặc định `http://localhost:8000`).

## Dữ liệu

Danh mục, sản phẩm, ảnh và giới hạn mỗi mẫu theo ngày lấy từ backend, nên cần
chạy backend trước. Trong `backend/`:

```bash
uv run alembic upgrade head
uv run python -m app.cli seed-sample   # 6 mẫu dùng thử
uv run uvicorn app.main:app --port 8000
```

Trước khi nhận đơn, chủ tiệm đăng nhập `/admin`, vào **Cấu hình** và nhập tài khoản ngân hàng; chưa có thì API từ chối mọi đơn.
Chỉ hotline, email và địa chỉ tiệm còn là hằng số trong `src/shared/shop/api.ts` (`CONTACT`).

Dữ liệu của khách nằm trong trình duyệt:

| Khóa | Nơi lưu | Nội dung |
|---|---|---|
| `flowershop.cart` | `localStorage` | Giỏ hàng |
| `flowershop.checkout` | `sessionStorage` | Thông tin đặt hàng đang nhập dở |

## Nối với API

| File | Gọi |
|---|---|
| `src/shared/catalog/api.ts` | mẫu hoa, danh mục, giới hạn theo ngày |
| `src/shared/shop/api.ts` | `/shop/config` (giờ, phí giao, ngân hàng), `/shop/full-dates` |
| `src/shared/orders/api.ts` | `POST /orders` (kèm `request_id`), `GET /orders/by-token/{token}` |

Giỏ, giao hàng và thanh toán chờ `useShopConfig()` rồi mới tính tiền. Kiểm tra ở
frontend chỉ để báo lỗi sớm; backend quyết định và trả câu lỗi tiếng Việt (409).
Trang chuyển khoản đi theo `token` của đơn, không theo mã đơn.

Test dùng API giả trong `src/test/fakeApi.ts` (mẫu hoa, cấu hình tiệm, đơn) với dữ liệu `mockCatalog.ts`.

## Trang quản trị `/admin`

Tạo tài khoản admin bằng `uv run python -m app.cli create-admin --email ... --full-name "..."` (trong `backend/`),
rồi đăng nhập ở `/admin/dang-nhap`. Ant Design chỉ nằm trong gói tải riêng của `/admin`
(`npm run check:split` kiểm tra).

| Menu | Làm được |
|---|---|
| Đơn hàng | Lọc theo ngày giao và trạng thái, xem chi tiết và lịch sử, đổi trạng thái, hủy, sửa phí giao của đơn |
| Sản phẩm | Thêm/sửa/ẩn mẫu, 3 kích thước, ảnh, giới hạn bó theo ngày |
| Danh mục | Thêm, ẩn/hiện, xóa |
| Cấu hình | Giờ giao/giờ làm việc, số đơn tối đa, phí giao, ngân hàng, ngày đặc biệt |

Dashboard, báo cáo, khách hàng, thanh toán chưa có backend nên menu ghi "sắp có". Code ở `src/admin/`
(`api/` gọi server, mỗi menu một thư mục); test dùng `src/test/fakeAdminApi.tsx`.

## Trang khách đợt 2

| Đường dẫn | Việc |
|---|---|
| `/tra-cuu` | Tra cứu đơn bằng mã đơn + SĐT/email |
| `/don-hang/:token` | Chi tiết, tiến độ, chuyển khoản (đơn chờ), hủy đơn |
| `/dang-nhap` | Đăng nhập, tạo tài khoản, quên mật khẩu, Google (`?returnTo=`, `?loi=google`) |
| `/dat-lai-mat-khau?token=` | Đặt mật khẩu mới (link trong email) |
| `/tai-khoan` | Hồ sơ, đổi mật khẩu, lịch sử đơn |

Người dùng hiện tại lấy qua `useCurrentUser` (`GET /auth/me`, 401 = khách). Yêu thích vẫn đọc từ máy; sau đăng nhập chỉ được sao lên tài khoản (`pushFavorites`).

## Sổ thanh toán trong quản trị

Ngăn chi tiết đơn (`/admin/don-hang`) có mục "Sổ thanh toán": 4 số (tổng, đã thu, đã hoàn, còn phải thu), trạng thái, từng dòng sổ và form "Ghi khoản thu / hoàn". Mỗi lần ghi mang một `request_id` (giữ khi bấm lại sau lỗi mạng, đổi khi sửa nội dung). Đơn hủy đã thu tiền có cảnh báo "cần hoàn"; danh sách đơn có cột "Thanh toán".
