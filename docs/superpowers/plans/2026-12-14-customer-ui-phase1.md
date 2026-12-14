# Customer UI Phase 1 (luồng mua hàng) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng giao diện thật cho luồng mua hàng của khách (trang chủ → danh sách → chi tiết → giỏ → giao hàng → thanh toán → chuyển khoản), chạy được bằng dữ liệu mẫu.

**Architecture:** Màn hình trong `frontend/src/customer/` chỉ đọc dữ liệu qua các hàm `api` trả `Promise` trong `frontend/src/shared/*/api.ts` (hiện là dữ liệu mẫu, sau này thay bằng `apiFetch`) thông qua TanStack Query. Giỏ hàng, bản nháp đặt hàng và đơn đã đặt nằm trong một kho nhỏ bọc Web Storage. Quy tắc nghiệp vụ là hàm thuần, tính theo giờ Việt Nam bằng `shared/time` đã có.

**Tech Stack:** React 19, React Router 7, Tailwind v4 + shadcn/ui (base-ui), TanStack Query, React Hook Form + Zod, dayjs, lucide-react, Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-14-customer-ui-phase1-design.md](../specs/2026-12-14-customer-ui-phase1-design.md). Mockup chuẩn: [docs/UI/ban-cuoi](../../UI/ban-cuoi/).

## Global Constraints

- Nhánh làm việc: `frontend-foundation` (người dùng chọn phát triển trên cùng một nhánh).
- Bố cục, câu chữ tiếng Việt và khoảng cách theo mockup `code.html` của từng màn; chỗ spec và mockup khác nhau thì theo spec.
- Màu: nền `#FFF8FA`, chữ `#49363D`, chữ phụ `#7D6870`, primary `#FADCE6`, nhấn/link `#A64F70`, viền `#D9A8B9`, lỗi `#BA4148`.
- Font: Crimson Pro (tiêu đề), Commissioner (thường), Source Code Pro (giá, mã), qua `@fontsource` (có subset `vietnamese`).
- Icon: `lucide-react`. Chỉ giao diện sáng.
- Tiền hiển thị dạng `480.000đ`.
- Mọi quy tắc thời gian dùng `shopTime` / `@/shared/time/orderRules`; không dùng `toISOString().slice()` hay giờ máy để lấy ngày.
- Trang khách không import `antd` (kiểm bằng `npm run check:split`).
- Không có cuộn ngang ở bề rộng 360px.
- Mỗi task kết thúc bằng: `npm --prefix frontend test` và `npm --prefix frontend run build` đạt, đánh dấu checkbox trong file này, cập nhật [docs/TIEN-DO.md](../../TIEN-DO.md), commit cả hai cùng code.
- Test cố định thời gian bằng `vi.useFakeTimers({ toFake: ["Date"] })` + `vi.setSystemTime(shopTime("2026-12-14 14:05").toDate())`.

## Review Focus

1. Khách ở múi giờ khác chọn ngày trên lịch: ngày lưu đúng là ngày đã bấm, không lệch một ngày (Task 7; test chạy `TZ=America/New_York`).
2. Bấm "Đặt đơn" hai lần liên tiếp: chỉ có một đơn, và kết thúc ở trang chuyển khoản chứ không bị đẩy về giỏ trống (Task 8).
3. `localStorage`/`sessionStorage` hỏng hoặc bị chặn: vẫn mua được trong phiên đang mở, không trang trắng (Task 2, Task 8).
4. Giỏ cũ chứa sản phẩm/kích thước không còn tồn tại, hoặc số lượng 0, âm, lẻ, 1000: bỏ mục sai, kẹp 1–99 (Task 5).
5. Để trang thanh toán quá lâu rồi mới bấm đặt: ngày giờ không còn đủ 24 giờ thì quay về bước 2 kèm lý do, giữ dữ liệu (Task 8).

---

## File Structure

```
frontend/public/images/                 # ảnh trích từ mockup (Task 1)
frontend/src/
  index.css                             # theme Hanyun (Task 1)
  app/router.tsx                        # toàn bộ route khách
  test/renderApp.tsx                    # render cả app ở một đường dẫn (Task 1)
  shared/
    format.ts                           # formatVnd, normalizeSearch
    storage.ts                          # createStore
    catalog/{types,mockCatalog,api,queries,filter}.ts
    shop/{api,queries}.ts
    favorites/useFavorites.ts           # bọc guestFavorites đã có
    cart/cart.ts
    checkout/{pricing,draft,validation}.ts
    orders/api.ts
  customer/
    layout/{MainLayout,SiteHeader,SiteFooter,CheckoutLayout,StepProgress,OrderSummary}.tsx
    components/{ProductCard,FavoriteButton,QtyStepper,QueryState}.tsx
    pages/{Home,Catalog,ProductDetail,Cart,Delivery,Payment,OrderSuccess,ComingSoon,NotFound}Page.tsx
```

`customer/CustomerLayout.tsx` được thay bằng `layout/MainLayout.tsx`. Test đặt cạnh file nguồn.

---

### Task 1: Theme, khung trang, định tuyến

**Files:**
- Modify: `frontend/src/index.css`, `frontend/src/app/router.tsx`, `frontend/src/app/router.test.tsx`, `frontend/index.html` (`lang="vi"`, title `Tiệm hoa Hanyun`), `frontend/package.json`
- Create: `frontend/public/images/*.jpg`, `shared/format.ts`, `shared/shop/api.ts`, `customer/layout/{MainLayout,SiteHeader,SiteFooter}.tsx`, `customer/pages/{ComingSoon,NotFound}Page.tsx`, `test/renderApp.tsx`
- Delete: `customer/CustomerLayout.tsx`
- Test: `shared/format.test.ts`, `app/router.test.tsx`

**Interfaces:**
- Produces:
  - `formatVnd(amount: number): string`; `normalizeSearch(text: string): string` (bỏ dấu kể cả `đ`, chữ thường, trim)
  - `SHOP: ShopConfig` và `getShopConfig(): Promise<ShopConfig>` với `ShopConfig = { deliveryHours: DailyHours; workingHours: DailyHours; shippingFee: number; hotline: string; email: string; address: string; bank: { name: string; accountNumber: string; accountHolder: string } }`
  - `renderApp(path: string): { user: UserEvent; router: DataRouter }` — memory router + `QueryClient` mới (`retry: false`)
  - `<SiteHeader cartCount={number} />`

- [x] **Step 1: Nhánh** — làm tiếp trên `frontend-foundation`
- [x] **Step 2: Sửa 3 điểm Minor từ review phần nền** (review ngày 14/12/2026: không có lỗi Critical/Important). Mỗi điểm viết test đỏ trước, commit riêng `fix: foundation review follow-ups`:
  - ghim `@ant-design/cssinjs` về `~2.1.2` (cùng bản antd dùng) để chỉ còn một bản; test render `AdminApp` rồi kiểm có `<style>` bắt đầu bằng `@layer antd`
  - thêm `errorElement` ở route gốc: thông báo tiếng Việt "Có lỗi xảy ra" và nút "Tải lại"
  - `scripts/check-admin-split.mjs` cũng phải fail khi chunk nạp tĩnh từ `index.html` chứa Ant Design
- [x] **Step 3: Viết test đỏ**

```ts
// shared/format.test.ts
expect(formatVnd(480000)).toBe("480.000đ");
expect(formatVnd(1250000)).toBe("1.250.000đ");
expect(formatVnd(0)).toBe("0đ");
expect(normalizeSearch("  Bó Hồng Đỏ ")).toBe("bo hong do");
```

```tsx
// app/router.test.tsx — giữ 2 test admin và phần beforeAll, đổi/thêm:
renderApp("/");            // findByRole("banner") chứa "Hanyun"; có link "Giỏ hàng"; findByRole("contentinfo") chứa "0903 842 168"
renderApp("/tra-cuu");     // heading "Đang phát triển", link "Về trang chủ" href "/"
renderApp("/khong-co");    // heading "Không tìm thấy trang"
```
Xóa assert heading `Flower Order Website` (trang chủ thật làm ở Task 3; `HomePage.test.tsx` giữ nguyên tới lúc đó).

- [x] **Step 4: Chạy** `npm --prefix frontend test` — Expected: FAIL (thiếu module, thiếu route)
- [x] **Step 5: Cài font** — `npm --prefix frontend i @fontsource/crimson-pro @fontsource-variable/commissioner @fontsource/source-code-pro`, gỡ `@fontsource-variable/geist`
- [x] **Step 6: Theme** — trong `index.css`: `--font-sans` Commissioner, `--font-heading` Crimson Pro, `--font-mono` Source Code Pro; gán biến shadcn theo Global Constraints (`--primary: #FADCE6`, `--primary-foreground: #49363D`, `--ring: #A64F70`, `--accent: #F8EEF1`); thêm token `--color-link: #A64F70`, `--color-surface-low: #FFF8FA`, `--color-surface: #FFFBFC`, `--color-success(-container)`, `--color-warning(-container)` lấy đúng mã trong `<script id="tailwind-config">` của mockup trang chủ. Bỏ khối `.dark`. Màu `accent` của mockup dùng tên `link` vì `accent` của shadcn là nền hover.
- [x] **Step 7: Trích ảnh** — script Python tạm (để ở scratchpad, không commit) đọc mọi `docs/UI/ban-cuoi/*/code.html`, với mỗi `<img src="data:image/...;base64,…">` ghi file theo tên ở cuối `data-stitch-original-src`. Expected: `frontend/public/images/` có `hanyun_flower_logo.jpg`, `hero_pastel_peony.jpg`, các `bouquet_*.jpg` (đủ cho 6 sản phẩm)
- [x] **Step 8: Code** — `format.ts`, `shop/api.ts` (giờ `07:00`–`21:00` cho cả hai, phí `30000`, hotline `0903 842 168`, email `cskh@hanyun.vn`, địa chỉ `128 Nguyễn Đình Chiểu, P. Võ Thị Sáu, Quận 3, TP.HCM`, ngân hàng `Ngân hàng mẫu` / `0000 0000 0000` / `TIEM HOA HANYUN`), header + menu di động + footer theo mockup trang chủ (không có chuông), `MainLayout` (header, `<Outlet/>` trong `<main>`, footer), hai trang phụ, route `/`, `/tra-cuu`, `/tai-khoan`, `/don-hang/:maDon`, `*`. `/admin/*` giữ nguyên.
- [x] **Step 9: Chạy** test, `run build`, `run check:split` — Expected: PASS
- [x] **Step 10: Cập nhật tiến độ, commit** — `feat: Hanyun theme, customer layout and routes`

### Task 2: Dữ liệu sản phẩm và kho lưu trữ

**Files:**
- Create: `shared/storage.ts`, `shared/catalog/{types,mockCatalog,api,queries,filter}.ts`, `shared/shop/queries.ts`, `customer/components/QueryState.tsx`
- Modify: `shared/shop/api.ts`
- Test: `shared/storage.test.ts`, `shared/catalog/filter.test.ts`, `shared/catalog/api.test.ts`

**Interfaces:**
- Produces:

```ts
type Category = { slug: string; name: string };
type Size = { id: "nho" | "vua" | "lon"; name: string; price: number; note: string };
type Product = { id: string; slug: string; name: string; categories: string[]; // slug
  flowers: string; description: string; images: string[]; sizes: Size[];
  createdAt: string; soldCount: number; dailyLimit: number };
type CatalogFilter = { q: string; category: string | null;
  price: "all" | "under600" | "600to900" | "over900";
  sort: "bestseller" | "newest" | "price-asc" | "price-desc" };
type Store<T> = { get(): T; set(value: T): void; subscribe(fn: () => void): () => void };

listProducts(): Promise<Product[]>;  getProduct(slug: string): Promise<Product | null>;
listCategories(): Promise<Category[]>;  getFullDates(): Promise<string[]>; // "YYYY-MM-DD"
useProducts(); useProduct(slug); useCategories(); useShopConfig(); useFullDates(); // UseQueryResult
minPrice(p: Product): number;  applyFilter(list: Product[], f: CatalogFilter): Product[];
parseFilter(params: URLSearchParams): CatalogFilter; // khóa URL: q, danh-muc, gia, sap-xep
createStore<T>(key: string, area: () => Storage, parse: (raw: unknown) => T): Store<T>;
<QueryState query={UseQueryResult<D>}>{(data: D) => ReactNode}</QueryState> // "Đang tải…" | lỗi + nút "Thử lại"
```

Dữ liệu (giá Nhỏ/Vừa/Lớn; danh mục; dailyLimit 5 trừ ghi chú):

| slug | Tên | Giá | Danh mục |
|---|---|---|---|
| hong-pastel-ban-mai | Bó Hồng Pastel Ban Mai | 480/650/920k | sinh-nhat, ky-niem |
| tulip-phan-ha-lan | Bó Tulip Phấn Hà Lan | 520/720/980k | ky-niem, cam-on |
| cam-tu-cau-suong-mai | Bó Cẩm Tú Cầu Sương Mai | 590/720/890k | tot-nghiep, sinh-nhat |
| mau-don-nang-tho | Bó Mẫu Đơn Nàng Thơ | 890/1150/1490k | ky-niem, cao-cap |
| hong-kem-binh-minh | Bó Hồng Kem Bình Minh | 680/850/1100k | sinh-nhat, cam-on |
| mau-don-hong-ecuador | Bó Mẫu Đơn & Hồng Ecuador (dailyLimit 2) | 1250/1650/2150k | cao-cap, ky-niem |

Danh mục: `sinh-nhat` Sinh nhật, `ky-niem` Kỷ niệm, `tot-nghiep` Tốt nghiệp, `cam-on` Cảm ơn, `cao-cap` Cao cấp. `soldCount` giảm dần theo thứ tự bảng; `createdAt` tăng dần theo thứ tự bảng. Ghi chú kích thước: `15 cành • Cao ~40cm`, `25 cành • Cao ~50cm`, `38 cành • Cao ~62cm`.

- [ ] **Step 1: Viết test đỏ**

```ts
// filter.test.ts — base = { q: "", category: null, price: "all", sort: "bestseller" }
applyFilter(P, {...base, q: "tulip"})          // ["tulip-phan-ha-lan"]
applyFilter(P, {...base, q: "cam tu cau"})     // ["cam-tu-cau-suong-mai"]
applyFilter(P, {...base, price: "under600"})   // đúng 3 mẫu đầu bảng
applyFilter(P, {...base, price: "600to900"})   // nàng thơ, hồng kem
applyFilter(P, {...base, price: "over900"})    // mau-don-hong-ecuador
applyFilter(P, {...base, sort: "price-asc"})[0].slug   // "hong-pastel-ban-mai"
applyFilter(P, {...base, sort: "newest"})[0].slug      // "mau-don-hong-ecuador"
applyFilter(P, {...base, category: "cao-cap"}).length  // 2
parseFilter(new URLSearchParams("gia=xyz&sap-xep=abc")) // toEqual(base)
```

```ts
// storage.test.ts
const s = createStore("k", () => localStorage, raw => Array.isArray(raw) ? raw : []);
localStorage.setItem("k", "{hỏng");  expect(s.get()).toEqual([]);
// area() ném lỗi (bị chặn): set([1]) không ném, get() vẫn trả [1], listener được gọi
// get() hai lần khi không đổi trả cùng một tham chiếu (cho useSyncExternalStore)
```

```ts
// api.test.ts (thời gian cố định 14/12/2026)
expect(await getFullDates()).toEqual(["2026-12-17"]);
expect(await getProduct("khong-co")).toBeNull();
// mọi sản phẩm: 3 kích thước, giá tăng dần, mọi ảnh tồn tại trong public/images (fs.existsSync)
```

- [ ] **Step 2: Chạy** — Expected: FAIL (thiếu module)
- [ ] **Step 3: Code** theo Interfaces. `createStore` giữ giá trị trong bộ nhớ, đọc Storage lười và nghe sự kiện `storage` để đồng bộ tab. `getFullDates` trả ngày hôm nay (giờ VN) + 3.
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: mock catalog, shop data and storage store`

### Task 3: Thẻ sản phẩm, yêu thích, trang chủ

**Files:**
- Create: `shared/favorites/useFavorites.ts`, `customer/components/{ProductCard,FavoriteButton}.tsx`
- Modify: `customer/pages/HomePage.tsx`, `customer/pages/HomePage.test.tsx`

**Interfaces:**
- Consumes: Task 2 queries, `toggleGuestFavorite`, `getGuestFavorites`, `GUEST_FAVORITES_KEY`
- Produces: `useFavorites(): { ids: string[]; toggle(id: string): void }` (vẫn đổi trạng thái khi Storage bị chặn); `<FavoriteButton productId={string} />` (`aria-pressed`, nhãn "Lưu vào yêu thích"/"Bỏ yêu thích"); `<ProductCard product={Product} />` (link `/mau-hoa/:slug`, tên, tên danh mục nối bằng " • ", "Từ 480.000đ")

- [ ] **Step 1: Viết test đỏ** (`HomePage.test.tsx`, dùng `renderApp("/")`)
  - heading "Hoa bó thủ công, gửi trọn tâm ý đúng giờ hẹn"; link "Chọn mẫu hoa đặt trước" tới `/mau-hoa`
  - "Được yêu thích nhất": đúng 4 thẻ, thẻ đầu là "Bó Hồng Pastel Ban Mai", có "Từ 480.000đ"
  - "Danh mục nổi bật": 4 ô, ô Sinh nhật ghi số mẫu đếm từ dữ liệu (`3 mẫu hoa`), href `/mau-hoa?danh-muc=sinh-nhat`
  - bấm tim → `aria-pressed="true"` và `getGuestFavorites()` chứa id; render lại vẫn pressed
- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `Trang_chủ_Hanyun` (hero, danh mục, 4 bán chạy, khối liên hệ với `tel:` và nút Zalo `https://zalo.me/0903842168`)
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: home page with favorites`

### Task 4: Danh sách sản phẩm

**Files:**
- Create: `customer/pages/CatalogPage.tsx`; Modify: `app/router.tsx` (`/mau-hoa`)
- Test: `customer/pages/CatalogPage.test.tsx`

**Interfaces:**
- Consumes: `parseFilter`, `applyFilter`, `ProductCard`, `useProducts`, `useCategories`

- [ ] **Step 1: Viết test đỏ**
  - `/mau-hoa`: "Hiển thị 6 mẫu hoa", 6 thẻ
  - gõ "tulip" vào ô "Tìm theo tên" → 1 thẻ, URL có `q=tulip`
  - `/mau-hoa?danh-muc=cao-cap` → 2 thẻ, nút "Cao cấp" `aria-pressed="true"`
  - chọn "Trên 900.000đ" rồi chip "Tốt nghiệp" → "Không tìm thấy mẫu hoa phù hợp"; bấm "Xem tất cả mẫu hoa" → 6 thẻ, URL sạch
  - `router.navigate(-1)` sau khi đổi danh mục khôi phục bộ lọc trước
- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `danh_s_ch_s_n_ph_m_hanyun`; bộ lọc đọc/ghi bằng `useSearchParams` (ô tìm dùng `replace: true`, chip và select tạo mục lịch sử); select dùng `<select>` gốc; lưới 1 cột (<640px), 2, 3
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: catalog page with search, filter and sort`

### Task 5: Giỏ hàng (dữ liệu) và trang chi tiết

**Files:**
- Create: `shared/cart/cart.ts`, `customer/components/QtyStepper.tsx`, `customer/pages/ProductDetailPage.tsx`
- Modify: `app/router.tsx` (`/mau-hoa/:slug`), `customer/layout/MainLayout.tsx` (số lượng giỏ)
- Test: `shared/cart/cart.test.ts`, `customer/pages/ProductDetailPage.test.tsx`

**Interfaces:**
- Produces:

```ts
type CartItem = { productId: string; sizeId: Size["id"]; qty: number };
type CartLine = { product: Product; size: Size; qty: number; lineTotal: number };
addToCart(item: CartItem): void;  // cùng sản phẩm + size thì cộng dồn
setQty(productId: string, sizeId: Size["id"], qty: number): void;
removeFromCart(productId: string, sizeId: Size["id"]): void;
clearCart(): void;
useCart(): CartItem[];
resolveCart(items: CartItem[], products: Product[]): CartLine[];
cartCount(lines: CartLine[]): number;
<QtyStepper value={number} onChange={(qty: number) => void} label={string} /> // 1..99
```
Khóa `flowershop.cart` trong `localStorage`.

- [ ] **Step 1: Viết test đỏ**

```ts
addToCart({ productId: A, sizeId: "vua", qty: 1 }); addToCart({ productId: A, sizeId: "vua", qty: 2 });
// 1 mục, qty 3
setQty(A, "vua", 1000);  // 99
setQty(A, "vua", 0);     // 1
// localStorage chứa [{qty:-1},{qty:1.5},{qty:"2"},{qty:1000},null,"x"] → chỉ giữ mục có qty là số, làm tròn xuống, kẹp 1..99
// resolveCart bỏ mục có productId hoặc sizeId không tồn tại
```
Trang chi tiết (`/mau-hoa/hong-pastel-ban-mai`): giá mặc định "650.000đ" (Size Vừa); bấm "Size Lớn" → "920.000đ" và "38 cành • Cao ~62cm"; tăng số lượng lên 2, "Thêm vào giỏ hàng" → thấy "Đã thêm vào giỏ hàng", link giỏ trên header ghi 2; bấm thumbnail thứ hai đổi `src` ảnh chính; `/mau-hoa/khong-co` → "Không tìm thấy trang".

- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `Chi_tiết_sản_phẩm_Hanyun` (breadcrumb, ảnh, loại hoa, ghi chú 24 giờ lấy giờ từ `useShopConfig`)
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: cart store and product detail page`

### Task 6: Bước 1 — trang giỏ hàng

**Files:**
- Create: `shared/checkout/pricing.ts`, `customer/layout/{CheckoutLayout,StepProgress,OrderSummary}.tsx`, `customer/pages/CartPage.tsx`
- Modify: `app/router.tsx` (nhóm route dùng `CheckoutLayout`)
- Test: `shared/checkout/pricing.test.ts`, `customer/pages/CartPage.test.tsx`

**Interfaces:**
- Produces:
  - `orderTotals(lines: CartLine[], shippingFee: number): { flowers: number; shipping: number; total: number; deposit: number; remaining: number }`
  - `<StepProgress current={1 | 2 | 3 | 4} />` — bước đã qua là link, bước sau không bấm được; bước 4 không có link quay lại; điện thoại hiện "Bước N/4 · Tên"
  - `<OrderSummary lines shippingFee>{children}</OrderSummary>` — khối "Tóm tắt đơn", `children` là nút hành động

- [ ] **Step 1: Viết test đỏ**

```ts
orderTotals([line(650000,1), line(520000,1), line(890000,1)], 30000)
// { flowers: 2060000, shipping: 30000, total: 2090000, deposit: 627000, remaining: 1463000 }
orderTotals([line(333335,1)], 0).deposit  // 100001 (Math.round)
orderTotals([], 30000).total              // 0
```
Trang: giỏ trống → "Giỏ hàng đang trống" + link "Chọn mẫu hoa", không có "Tiếp tục"; giỏ 2 mục → tổng đúng; tăng số lượng → tổng đổi; "Xóa" bỏ mục; "Tiếp tục" tới `/dat-hang/giao-hang`.

- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `gio_hang`. Đang tải sản phẩm thì không được coi giỏ là trống.
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: cart page with order summary`

### Task 7: Bước 2 — giao hàng

**Files:**
- Create: `shared/checkout/{draft,validation}.ts`, `components/ui/calendar.tsx` (qua `npx shadcn@latest add calendar popover`), `customer/pages/DeliveryPage.tsx`
- Modify: `app/router.tsx`, `package.json`
- Test: `shared/checkout/validation.test.ts`, `customer/pages/DeliveryPage.test.tsx`

**Interfaces:**
- Consumes: `hasAtLeast24hBefore`, `isWithinHours`, `useCart`, `resolveCart`, `useFullDates`, `OrderSummary`, `StepProgress`
- Produces:

```ts
type DeliveryDraft = { date: string; time: string; name: string; phone: string; address: string; card: string };
type OrdererDraft = { name: string; phone: string; email: string; note: string; payMode: "deposit" | "full" };
type CheckoutDraft = { delivery: Partial<DeliveryDraft>; orderer: Partial<OrdererDraft>; rejection?: string };
draftStore: Store<CheckoutDraft>;  // sessionStorage, khóa "flowershop.checkout"
deliverySchema: z.ZodType<DeliveryDraft>;  ordererSchema: z.ZodType<OrdererDraft>;
dateKey(day: Date): string;        // lấy năm/tháng/ngày của lịch, không đổi múi giờ
isDateSelectable(date: string, hours: DailyHours, fullDates: string[], now: Dayjs): boolean;
checkSchedule(date: string, time: string, ctx: { lines: CartLine[]; hours: DailyHours;
  fullDates: string[]; now: Dayjs }): { field: "date" | "time"; message: string } | null;
```
Thông báo (kiểm theo thứ tự này):
1. `time` — `Vui lòng chọn giờ nhận trong khung 07:00 – 21:00.` (giờ lấy từ cấu hình)
2. `time` — `Cần đặt trước ít nhất 24 giờ so với giờ nhận.`
3. `date` — `Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác.`
4. `date` — `<Tên> chỉ nhận tối đa <n> bó trong một ngày.` (cộng mọi size cùng sản phẩm)

- [ ] **Step 1: Viết test đỏ** (now = 14/12/2026 14:05)

```ts
checkSchedule("2026-12-15", "14:05", ok)   // null (đúng 24 giờ)
checkSchedule("2026-12-15", "14:04", ok)   // message 2
checkSchedule("2026-12-16", "21:01", ok)   // message 1
checkSchedule("2026-12-17", "09:00", ok)   // message 3
// Ecuador qty 2 ở "vua" + 1 ở "lon" → message 4
isDateSelectable("2026-12-15", H, [], now) // true
isDateSelectable("2026-12-14", H, [], now) // false
isDateSelectable("2026-12-17", H, ["2026-12-17"], now) // false
expect(dateKey(new Date(2026, 11, 16))).toBe("2026-12-16");
deliverySchema: phone "0912 345 678" hợp lệ; "12345" không; card 301 ký tự không
```
Trang: giỏ trống → chuyển về `/gio-hang`; bấm "Tiếp tục" khi trống hiện lỗi ở từng ô bắt buộc; mở lịch, bấm ngày 16 → ô ngày hiện "16/12/2026" và draft `date` là `2026-12-16`; ngày 17 bị disabled; điền đủ → tới `/dat-hang/thanh-toan`; render lại thấy dữ liệu cũ.

- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Cài** `react-hook-form zod @hookform/resolvers`, thêm Calendar/Popover của shadcn; nếu CLI sinh mã không chạy với base-ui thì sửa tại chỗ
- [ ] **Step 4: Code** theo mockup `giao_hang` (không có sổ người nhận). Lịch dùng locale `vi`, tuần bắt đầu thứ Hai, chú thích ngày hết chỗ. Ghi draft mỗi khi ô đổi. Hiện `draft.rejection` ở đầu form và xóa nó khi khách sửa.
- [ ] **Step 5: Chạy** test, build, `check:split` — Expected: PASS
- [ ] **Step 6: Cập nhật tiến độ, commit** — `feat: delivery step with schedule rules`

### Task 8: Bước 3 — thanh toán và đặt đơn

**Files:**
- Create: `shared/orders/api.ts`, `customer/pages/PaymentPage.tsx`
- Modify: `app/router.tsx`
- Test: `shared/orders/api.test.ts`, `customer/pages/PaymentPage.test.tsx`

**Interfaces:**
- Consumes: `checkSchedule`, `deliverySchema`, `ordererSchema`, `orderTotals`, `paymentDeadline`, `draftStore`, `clearCart`
- Produces:

```ts
type OrderInput = { items: CartItem[]; delivery: DeliveryDraft; orderer: OrdererDraft };
type Order = { code: string; placedAt: string; paymentDeadline: string; delivery: DeliveryDraft; orderer: OrdererDraft;
  lines: { name: string; sizeName: string; qty: number; price: number }[];
  totals: ReturnType<typeof orderTotals>; payNow: number };
class OrderRejectedError extends Error {}
createOrder(input: OrderInput): Promise<Order>;  getOrder(code: string): Promise<Order | null>;
```
Đơn lưu `localStorage`, khóa `flowershop.orders`. `code` = `HY` + `yymmdd` (giờ VN) + số thứ tự 2 chữ số trong ngày. `createOrder` kiểm lại bằng cùng schema và `checkSchedule`; sai thì ném `OrderRejectedError(message)`.

- [ ] **Step 1: Viết test đỏ**
  - `createOrder` với giỏ 2.060.000đ, `deposit`: `code` = `HY26121401`, `payNow` 627000, `paymentDeadline` = 16:05 giờ VN; đơn thứ hai `HY26121402`; `full` → `payNow` 2090000
  - giỏ rỗng, hoặc ngày `2026-12-17` → ném `OrderRejectedError`, không lưu đơn
  - `localStorage` bị chặn: `createOrder` rồi `getOrder(code)` vẫn trả đơn
  - Trang: thiếu dữ liệu bước 2 → về `/dat-hang/giao-hang`; mặc định chọn "Đặt cọc trước 30%", đổi sang 100% thì "Cần chuyển khoản ngay" đổi; email sai → lỗi, không đặt
  - `await user.dblClick(Đặt đơn)` → đúng 1 đơn trong kho, pathname `/dat-hang/thanh-cong/HY26121401`, giỏ và draft rỗng
  - đổi `setSystemTime` sang `2026-12-15 10:00` với giờ nhận `2026-12-16 09:00` rồi bấm đặt → về bước 2, thấy "Cần đặt trước ít nhất 24 giờ so với giờ nhận.", tên người nhận còn nguyên
- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `thanh_toan`. Gọi qua `useMutation`, nút disabled khi đang gửi; thành công: điều hướng trước (`replace: true`), rồi mới xóa giỏ và draft, để guard giỏ trống không đẩy về bước 1.
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: payment step and mock order placement`

### Task 9: Bước 4 — chuyển khoản

**Files:**
- Create: `customer/pages/OrderSuccessPage.tsx`; Modify: `app/router.tsx`
- Test: `customer/pages/OrderSuccessPage.test.tsx`

**Interfaces:**
- Consumes: `getOrder`, `useShopConfig`, `StepProgress`, `formatVnd`

- [ ] **Step 1: Viết test đỏ**
  - hiện `#HY26121401`, "627.000đ", nội dung chuyển khoản `HY26121401`, "Hết hạn lúc 16:05 ngày 14/12/2026", đếm ngược `02:00:00`
  - chữ "Dữ liệu mẫu — đừng chuyển tiền"
  - "Sao chép" ở số tài khoản ghi clipboard `000000000000` và hiện "Đã sao chép"
  - thời gian 16:06 → "Đơn đã hết hạn thanh toán", không còn số tài khoản
  - đặt lúc 20:30 → hết hạn "08:30 ngày 15/12/2026"
  - mã lạ → "Không tìm thấy trang"
- [ ] **Step 2: Chạy** — Expected: FAIL
- [ ] **Step 3: Code** theo mockup `trang_sau_khi_t_hanyun`; đếm ngược `HH:MM:SS` là tổng thời gian còn lại đến hạn, cập nhật mỗi giây, dừng ở 0; nút "Xem chi tiết & theo dõi đơn" tới `/don-hang/:maDon`; clipboard không có thì không crash
- [ ] **Step 4: Chạy** test + build — Expected: PASS
- [ ] **Step 5: Cập nhật tiến độ, commit** — `feat: bank transfer page with payment countdown`

### Task 10: Kiểm tra thật trên trình duyệt

**Files:**
- Modify: các file màn hình cần chỉnh, `frontend/README.md`, `docs/TIEN-DO.md`

- [ ] **Step 1:** chạy `npm --prefix frontend run dev`, dùng Playwright đi hết luồng từ `/` đến trang chuyển khoản ở 1280×800 và 360×740, chụp mỗi màn
- [ ] **Step 2:** so từng ảnh với mockup tương ứng; sửa lệch bố cục/màu/chữ
- [ ] **Step 3:** ở 360px mỗi trang `document.documentElement.scrollWidth <= 360`; console không có lỗi
- [ ] **Step 4:** tải lại ở bước 2 và 3 còn nguyên dữ liệu; nút Back chạy đúng
- [ ] **Step 5:** `npm --prefix frontend test`, `run build`, `run lint`, `run check:split` — Expected: PASS
- [ ] **Step 6:** README ghi cách chạy, dữ liệu mẫu và chỗ thay bằng API thật; cập nhật `docs/TIEN-DO.md`; commit `docs: customer UI phase 1 verified`
