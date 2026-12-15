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

Trước khi nhận đơn, chủ tiệm phải nhập tài khoản ngân hàng bằng
`PUT /admin/shop/settings` (xem `docs/TIEN-DO.md`); chưa có thì API từ chối mọi đơn.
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
