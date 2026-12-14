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

Phần còn lại vẫn là dữ liệu mẫu:

- Giờ giao và giờ làm việc 07:00 – 21:00, phí giao 30.000đ.
- Ngày thứ 3 kể từ hôm nay đã hết chỗ.
- Tài khoản ngân hàng là **giả**, đừng chuyển tiền.
- Đơn hàng chỉ lưu trong trình duyệt.

Dữ liệu của khách nằm trong trình duyệt:

| Khóa | Nơi lưu | Nội dung |
|---|---|---|
| `flowershop.cart` | `localStorage` | Giỏ hàng |
| `flowershop.checkout` | `sessionStorage` | Thông tin đặt hàng đang nhập dở |
| `flowershop.orders` | `localStorage` | Đơn đã đặt |

## Chỗ thay bằng API thật

Đã nối: `src/shared/catalog/api.ts`. Còn lại, khi backend có đơn hàng:

| File | Hàm |
|---|---|
| `src/shared/shop/api.ts` | `getShopConfig`, `getFullDates` |
| `src/shared/orders/api.ts` | `createOrder`, `getOrder` |

Lưu ý khi nối: `src/shared/shop/api.ts` còn được đọc trực tiếp qua hằng `SHOP`
(phí giao, khung giờ, ngân hàng) ở các màn đặt hàng; chuyển những chỗ đó sang
`useShopConfig()`. Kiểm tra ở frontend chỉ để hiển thị, backend quyết định.

Test dùng API giả trong `src/test/fakeApi.ts` với dữ liệu `mockCatalog.ts`.
