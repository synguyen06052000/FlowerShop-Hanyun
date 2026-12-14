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

## Dữ liệu mẫu

Chưa có backend, nên luồng mua hàng chạy bằng dữ liệu mẫu:

- 6 mẫu hoa, giá và ảnh lấy từ mockup.
- Giờ giao và giờ làm việc 07:00 – 21:00, phí giao 30.000đ.
- Ngày thứ 3 kể từ hôm nay đã hết chỗ; mỗi mẫu tối đa 5 bó một ngày, riêng
  "Bó Mẫu Đơn & Hồng Ecuador" 2 bó.
- Tài khoản ngân hàng là **giả**, đừng chuyển tiền.

Dữ liệu của khách nằm trong trình duyệt:

| Khóa | Nơi lưu | Nội dung |
|---|---|---|
| `flowershop.cart` | `localStorage` | Giỏ hàng |
| `flowershop.checkout` | `sessionStorage` | Thông tin đặt hàng đang nhập dở |
| `flowershop.orders` | `localStorage` | Đơn đã đặt |

## Chỗ thay bằng API thật

Màn hình chỉ đọc dữ liệu qua các hàm trả `Promise` dưới đây (gọi qua TanStack
Query). Khi có backend, thay phần trong các hàm này bằng `apiFetch`
(`src/shared/api/client.ts`):

| File | Hàm |
|---|---|
| `src/shared/catalog/api.ts` | `listProducts`, `getProduct`, `listCategories` |
| `src/shared/shop/api.ts` | `getShopConfig`, `getFullDates` |
| `src/shared/orders/api.ts` | `createOrder`, `getOrder` |

Lưu ý khi nối: `src/shared/shop/api.ts` còn được đọc trực tiếp qua hằng `SHOP`
(phí giao, khung giờ, ngân hàng) ở các màn đặt hàng; chuyển những chỗ đó sang
`useShopConfig()`. Kiểm tra ở frontend chỉ để hiển thị, backend quyết định.
