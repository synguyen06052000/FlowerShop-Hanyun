# Connect Customer UI to Catalog API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Sửa 4 lỗi backend từ review, rồi cho trang khách đọc sản phẩm từ FastAPI.

**Architecture:** Chỉ thay phần trong `frontend/src/shared/catalog/api.ts` (lớp API sẵn có), ánh xạ `snake_case` và id số sang kiểu `Product` hiện tại. Test giao diện dùng một API giả đặt trong `src/test/`.

**Tech Stack:** như hiện có; không thêm thư viện.

**Spec:** [2026-12-15-connect-catalog-design.md](../specs/2026-12-15-connect-catalog-design.md)

## Global Constraints

- Test backend cần PostgreSQL; dùng cụm tạm như plan trước, xong trả `backend/.env` về như cũ.
- Giao diện: thông báo tiếng Việt; trang khách không kéo Ant Design vào bundle đầu vào (`npm run check:split`).

## Review Focus

1. Backend không chạy ở bước giao hàng: báo lỗi tại ô ngày, không cho qua bước, không trắng trang (Task 4).
2. Mẫu không có ảnh: thẻ, chi tiết, giỏ hiện ảnh giữ chỗ (Task 3).
3. Mẫu chỉ có 1 cỡ (không có "vua"): chi tiết và thêm giỏ dùng đúng cỡ đó (Task 3).
4. Nạp dữ liệu mẫu chạy hai lần: không trùng sản phẩm, danh mục, ảnh (Task 2).
5. Cửa hàng chưa có mẫu nào: trang chủ và danh sách không lỗi (Task 3).

---

### Task 1: Sửa 4 lỗi backend

**Files:** Modify `backend/app/catalog/{schemas,service,admin_router}.py`, `backend/app/main.py`, `backend/tests/{conftest.py,test_products_admin.py,test_product_images.py,test_categories.py,test_product_limits.py}`

- [x] **Step 1: Viết test thất bại:** PUT thiếu `is_active`/`description`/`note` → 422 và mẫu ẩn vẫn ẩn; hai luồng tải ảnh thứ 8 cùng lúc → đúng 1 thành công; file ngoài `products/` trong `MEDIA_DIR` → 404; slug bị yêu cầu khác lấy mất → vẫn 201; hai phiên đặt giới hạn cùng ngày → không lỗi.
- [x] **Step 2: Chạy** `uv run pytest -q` — Expected: 5 nhóm test mới FAIL.
- [x] **Step 3: Sửa:** `ProductUpdate` bắt buộc các trường; `add_image` khóa dòng sản phẩm (`with_for_update`); mount `media_dir/"products"` ở `/media/products`; tạo sản phẩm, danh mục thử lại khi `IntegrityError`; giới hạn ngày dùng `on_conflict_do_update`.
- [x] **Step 4: Chạy** `uv run pytest -q` — Expected: tất cả pass.
- [x] **Step 5: Commit** `fix: catalog review findings`

### Task 2: Lệnh nạp dữ liệu mẫu

**Files:** Create `backend/app/seed.py`, `backend/tests/test_seed.py`; Modify `backend/app/cli.py`

**Interfaces:** `seed_sample(db: Session, storage: LocalImageStorage, images_dir: Path) -> int` (số sản phẩm mới tạo); CLI `uv run python -m app.cli seed-sample`, ảnh lấy từ `frontend/public/images`.

- [x] **Step 1: Viết test thất bại:** lần đầu trả 6, 5 danh mục (slug `sinh-nhat`, `ky-niem`, `tot-nghiep`, `cam-on`, `cao-cap`), mỗi mẫu 3 cỡ và có ảnh, "Bó Mẫu Đơn & Hồng Ecuador" giới hạn 2, mẫu khác 5; lần hai trả 0, số lượng không đổi; `GET /catalog/products` theo thứ tự của `mockCatalog.ts`.
- [x] **Step 2: Chạy** `uv run pytest tests/test_seed.py -q` — Expected: FAIL.
- [x] **Step 3: Cài đặt**, dữ liệu chép từ `mockCatalog.ts`; bỏ qua mẫu và danh mục đã có theo tên.
- [x] **Step 4: Chạy** `uv run pytest -q` — Expected: pass.
- [x] **Step 5: Commit** `feat: seed-sample command`

### Task 3: Lớp dữ liệu sản phẩm gọi API

**Files:** Modify `frontend/src/shared/catalog/api.ts`, `queries.ts`, `frontend/src/test/setup.ts`; Move `shared/catalog/mockCatalog.ts` → `src/test/mockCatalog.ts`; Create `src/test/fakeApi.ts`, `public/images/placeholder.svg`, `shared/catalog/api.test.ts` (viết lại)

**Interfaces:**
- `listProducts(): Promise<Product[]>`, `getProduct(slug): Promise<Product | null>` (404 → null, lỗi khác ném), `listCategories()`, `getDailyLimits(date: string): Promise<Record<string, number>>`; `PLACEHOLDER_IMAGE = "/images/placeholder.svg"`.
- `fakeApi.ts`: `installFakeApi(options?: { products?: Product[]; limits?: Record<string, number>; failing?: string })`; `setup.ts` gọi trong `beforeEach`.

- [x] **Step 1: Viết test thất bại** trong `api.test.ts`: id số thành chuỗi, `snake_case` thành `camelCase`; `images: []` thành ảnh giữ chỗ; 404 → null; 500 ném lỗi; giới hạn ngày. Thêm test trang: mẫu 1 cỡ thêm đúng cỡ; danh sách rỗng không lỗi.
- [x] **Step 2: Chạy** `npm test` — Expected: FAIL.
- [x] **Step 3: Cài đặt.**
- [x] **Step 4: Chạy** `npm test && npm run build` — Expected: pass.
- [x] **Step 5: Commit** `feat: load catalog from the API`

### Task 4: Giới hạn theo ngày

**Files:** Modify `shared/checkout/validation.ts`, `shared/orders/api.ts`, `customer/pages/{DeliveryPage,PaymentPage,CartPage}.tsx` và test tương ứng

**Interfaces:** `overDailyLimit(lines, limits?: Record<string, number>): { product: Product; limit: number }[]`; `ScheduleContext` thêm `limits?`; thiếu mục thì dùng `product.dailyLimit`.

- [x] **Step 1: Viết test thất bại:** ngày có giới hạn riêng 1 bó chặn đơn 2 bó ở bước giao và ở `createOrder`; ngày nới lên 10 cho đặt 3 bó mẫu mặc định 2; API giới hạn lỗi → ở lại bước giao, báo "Không kiểm tra được giới hạn ngày này, vui lòng thử lại."; giỏ hàng nói "Ngày thường tiệm nhận tối đa N bó mẫu này."
- [x] **Step 2: Chạy** `npm test` — Expected: FAIL.
- [x] **Step 3: Cài đặt.**
- [x] **Step 4: Chạy** `npm test && npm run build && npm run check:split` — Expected: pass.
- [x] **Step 5: Commit** `feat: enforce per-day product limits from the API`

### Task 5: Chạy thử trên trình duyệt

- [x] **Step 1:** Chạy backend (database tạm), `seed-sample`, `npm run dev`; mở trang chủ, danh sách, chi tiết, giỏ, giao hàng, đặt đơn ở 1280px và 360px; không có lỗi console.
- [x] **Step 2:** Cập nhật `docs/TIEN-DO.md`; **Commit** `docs: customer UI reads the catalog API`
