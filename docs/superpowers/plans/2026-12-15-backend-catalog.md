# Backend Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Backend giữ danh mục, sản phẩm 3 kích thước, ảnh, giới hạn mỗi mẫu theo ngày và yêu thích.

**Architecture:** Hai module mới trong app FastAPI sẵn có: `app/catalog` (danh mục, sản phẩm, ảnh, giới hạn) và `app/favorites`. Router công khai và router quản trị tách riêng; router quản trị gắn `require_admin` ở cấp router như `app/shop/router.py`. Ảnh lưu trên đĩa sau lớp `LocalImageStorage`, phát qua `/media`.

**Tech Stack:** như plan nền (Python 3.12, FastAPI, SQLAlchemy 2 sync, Alembic, PostgreSQL 17, pytest), thêm `python-multipart`.

**Spec:** [docs/superpowers/specs/2026-12-15-backend-catalog-design.md](../specs/2026-12-15-backend-catalog-design.md)

## Global Constraints

- Lệnh chạy trong `backend/`. Test cần PostgreSQL theo `backend/.env`. Nếu `.env` còn `<mật khẩu>` hoặc service đang tắt: tạo cụm tạm bằng `initdb` (trong thư mục tạm của phiên, `scram-sha-256`, cổng 5433), tạo `flowershop` và `flowershop_test`, trỏ `.env` sang đó, xong thì tắt cụm và trả `.env` về như cũ. Không tự bật service của máy.
- Kích thước: đúng ba mã `nho`, `vua`, `lon`, tên cố định `"Size Nhỏ"`, `"Size Vừa"`, `"Size Lớn"`; mỗi mẫu 1–3 cỡ, không trùng.
- Giá là số nguyên đồng, 1 đến 1_000_000_000. Giới hạn bó 0 đến 100_000.
- Ảnh: JPG, PNG, WebP; tối đa 5 MB (5 × 1024 × 1024 byte); tối đa 8 ảnh một mẫu.
- Sản phẩm không xóa, chỉ ẩn (`is_active = false`). Sản phẩm ẩn không xuất hiện ở bất kỳ endpoint công khai nào.
- Slug sinh từ tên khi tạo, không đổi khi đổi tên (cả sản phẩm và danh mục).
- Endpoint `/admin/*` yêu cầu `require_admin`. Thông báo lỗi bằng tiếng Việt. JSON dùng `snake_case`.
- Id trong đường dẫn khai `Annotated[int, Path(ge=1, le=2_147_483_647)]`; chuỗi nhập từ người dùng từ chối ký tự NUL.
- Model mới phải được thêm vào danh sách module trong `backend/alembic/env.py`. Sau mỗi migration: `uv run alembic upgrade head && uv run alembic check` báo `No new upgrade operations detected.`
- Cuối mỗi task: cập nhật bảng "Backend sản phẩm" trong `docs/TIEN-DO.md` (thêm bảng ở Task 1) và đánh dấu checkbox trong plan này.

## Review Focus

1. Hai sản phẩm trùng tên, hoặc tên chỉ có ký hiệu: vẫn tạo được, slug không trùng, không lỗi 500 (Task 2).
2. Sửa sản phẩm mà giữ nguyên mã kích thước (chỉ đổi giá): lưu được, không lỗi trùng khóa (Task 2).
3. Số quá lớn trong đường dẫn hoặc thân yêu cầu (id, giá, giới hạn): trả 422, không lỗi 500 (Task 2, Task 5).
4. File không phải ảnh được đổi tên thành `.jpg`, hoặc tên file chứa `../`: bị từ chối hoặc tên bị bỏ qua; không ghi gì ra ngoài thư mục ảnh (Task 4).
5. Danh sách yêu thích của khách chứa mã cũ kiểu chữ, mã trùng, mã không tồn tại: gộp vẫn thành công, bỏ qua phần sai (Task 6).

---

## File Structure

```
backend/app/
  catalog/
    slug.py          # slugify, unique_slug
    models.py        # Category, Product, ProductSize, ProductImage, ProductDayLimit
    schemas.py
    service.py       # nghiệp vụ danh mục, sản phẩm, giới hạn
    router.py        # /catalog/*
    admin_router.py  # /admin/categories, /admin/products
    images.py        # LocalImageStorage, detect_image_type
  favorites/
    models.py        # Favorite
    router.py        # /favorites
backend/tests/
  test_categories.py, test_products_admin.py, test_catalog_public.py,
  test_product_images.py, test_product_limits.py, test_favorites.py
```

Fixture sẵn có trong `tests/conftest.py`: `db`, `app`, `client`, `admin_client` (đã đăng nhập admin, cùng đối tượng với `client`), `make_user`, `login_as`.

---

### Task 1: Danh mục

**Files:**
- Create: `app/catalog/{__init__,slug,models,schemas,service,router,admin_router}.py`, `alembic/versions/0004_categories.py`, `tests/test_categories.py`
- Modify: `app/main.py`, `alembic/env.py`, `docs/TIEN-DO.md`

**Interfaces:**
- Consumes: `require_admin` (`app/auth/deps.py`), `Base`, `get_db` (`app/core/db.py`).
- Produces:
  - `slugify(text: str) -> str`: bỏ dấu tiếng Việt (`đ` → `d`), chữ thường, mọi cụm ký tự khác `a-z0-9` thành `-`, bỏ `-` hai đầu, cắt 100 ký tự; rỗng thì trả `"muc"`.
  - `unique_slug(db: Session, model, base: str) -> str`: thêm `-2`, `-3`… khi trùng.
  - `Category(id, slug: str unique, name: str(80), is_hidden: bool = False)`, bảng `categories`.
  - `GET /catalog/categories` → `[{slug, name}]`, chỉ danh mục không ẩn, theo `id`.
  - `GET /admin/categories` → `[{id, slug, name, is_hidden}]`.
  - `POST /admin/categories` `{name}` → 201. `PATCH /admin/categories/{id}` `{name?, is_hidden?}`. `DELETE /admin/categories/{id}` → 204.
  - Tên trùng (không phân biệt hoa thường) → 409 `"Tên danh mục đã tồn tại"`; id không có → 404.

- [x] **Step 1: Viết test thất bại** trong `tests/test_categories.py`:
  - `test_slugify`: `slugify("Hoa Đám Cưới 20/10") == "hoa-dam-cuoi-20-10"`, `slugify("!!!") == "muc"`.
  - `test_create_and_list_public`: tạo `"  Sinh nhật "` → 201, `name == "Sinh nhật"`, `slug == "sinh-nhat"`; `GET /catalog/categories` == `[{"slug": "sinh-nhat", "name": "Sinh nhật"}]`.
  - `test_duplicate_name_case_insensitive`: tạo `"Sinh nhật"` rồi `"sinh NHẬT"` → 409.
  - `test_colliding_slug_gets_suffix`: `"Hoa 8/3"` rồi `"Hoa 8-3"` → slug `"hoa-8-3"`, `"hoa-8-3-2"`.
  - `test_rename_keeps_slug`; `test_hidden_category_not_public` (ẩn → public `[]`, admin vẫn thấy).
  - `test_delete_empty_category`: 204, admin list `[]`.
  - `test_invalid_name`: `""`, `"   "`, `"a\u0000b"`, 81 ký tự → 422.
  - `test_admin_only`: chưa đăng nhập → 401, khách thường → 403.

- [x] **Step 2: Chạy** `uv run pytest tests/test_categories.py -q` — Expected: FAIL (404 hoặc lỗi import).

- [x] **Step 3: Cài đặt** các file trên và migration `0004` (autogenerate với `--rev-id 0004`, đọc lại).

- [x] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.

- [x] **Step 5: Commit** `feat: product categories`

---

### Task 2: Sản phẩm và 3 kích thước (quản trị)

**Files:**
- Modify: `app/catalog/{models,schemas,service,admin_router}.py`, `tests/conftest.py`, `tests/test_categories.py`
- Create: `alembic/versions/0005_products.py`, `tests/test_products_admin.py`

**Interfaces:**
- Consumes: `Category`, `slugify`, `unique_slug` (Task 1).
- Produces:
  - `SIZE_NAMES: dict[str, str] = {"nho": "Size Nhỏ", "vua": "Size Vừa", "lon": "Size Lớn"}` (thứ tự này là thứ tự trả về).
  - `Product(id, slug str(120) unique, name str(120), flowers str(500), description Text, is_active bool = True, daily_limit int, created_at timestamptz)`; quan hệ `sizes`, `categories` (bảng nối `product_categories`, FK danh mục `ondelete="RESTRICT"`).
  - `ProductSize(product_id, code str(3), price int, note str(120))`, khóa chính `(product_id, code)`, CHECK mã thuộc ba mã và `price > 0`.
  - `ProductIn`: `name` (1–120), `flowers` (1–500), `description` (0–5000, mặc định `""`), `category_ids: list[int]` (bỏ trùng, được rỗng), `sizes: list[{id, price, note = ""}]`, `daily_limit: int`, `is_active: bool = True`.
  - `AdminProductOut`: `{id, slug, name, flowers, description, is_active, daily_limit, category_ids, sizes: [{id, name, price, note}], created_at}`.
  - `GET /admin/products` (mới nhất trước), `GET /admin/products/{id}`, `POST /admin/products` → 201, `PUT /admin/products/{id}` (thay toàn bộ).
  - Id danh mục không có → 422 `"Danh mục không tồn tại"`. Sản phẩm không có → 404 `"Không tìm thấy sản phẩm"`.
  - `DELETE /admin/categories/{id}` còn sản phẩm → 409 `"Danh mục còn sản phẩm, chỉ có thể ẩn"`.
  - `tests/conftest.py`: `product_payload(**overrides) -> dict` và fixture `create_product(admin_client)` → hàm `(**overrides) -> dict` (JSON trả về, assert 201). Mặc định: name `"Bó Hồng Pastel"`, flowers `"Hoa hồng"`, đủ 3 cỡ giá 480000/650000/920000, `daily_limit` 5, `category_ids` `[]`.

- [x] **Step 1: Viết test thất bại** trong `tests/test_products_admin.py`:
  - `test_create_product`: slug `"bo-hong-pastel"`, `[s["id"] for s in sizes] == ["nho","vua","lon"]`, `sizes[0]["name"] == "Size Nhỏ"`, `is_active` true.
  - `test_sizes_returned_in_fixed_order`: gửi `lon, nho` → trả `nho, lon`.
  - `test_single_size_allowed`.
  - `test_invalid_sizes` (parametrize): `[]`, trùng mã, mã `"xl"`, giá `0`, giá `1_000_000_001` → 422, `GET /admin/products` vẫn `[]`.
  - `test_update_keeps_slug_and_same_size_codes`: PUT đổi tên và giá, giữ 3 mã → 200, slug cũ, giá mới.
  - `test_update_can_drop_and_add_sizes`: còn 1 cỡ rồi lại 3 cỡ → 200.
  - `test_same_name_and_symbol_only_name`: hai sản phẩm cùng tên → slug `…` và `…-2`; tên `"***"` → 201.
  - `test_unknown_category` → 422, không tạo sản phẩm.
  - `test_huge_numbers`: `daily_limit` `100_001` → 422; `GET /admin/products/99999999999` → 422.
  - `test_admin_only`: khách thường → 403.
  - Trong `test_categories.py`: `test_category_with_products_cannot_be_deleted` → 409, ẩn thì được (200).

- [x] **Step 2: Chạy** `uv run pytest tests/test_products_admin.py -q` — Expected: FAIL.

- [x] **Step 3: Cài đặt.** Khi sửa kích thước, cập nhật tại chỗ dòng cùng mã, thêm mã mới, xóa mã bỏ; không thay cả danh sách bằng đối tượng mới (SQLAlchemy sẽ INSERT trước DELETE và trùng khóa).

- [x] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.

- [x] **Step 5: Commit** `feat: admin product management with three fixed sizes`

---

### Task 3: Danh sách và chi tiết cho khách

**Files:**
- Modify: `app/catalog/{schemas,service,router}.py`
- Create: `tests/test_catalog_public.py`

**Interfaces:**
- Consumes: `Product`, `create_product` (Task 2).
- Produces:
  - `ProductOut`: `{id, slug, name, categories: [slug], flowers, description, images: [url], sizes: [{id, name, price, note}], created_at, sold_count, daily_limit}`. `categories` bỏ danh mục ẩn; `images` là `[]` cho đến Task 4; `sold_count` luôn `0`.
  - `GET /catalog/products` → `list[ProductOut]` đang bán, sắp theo `created_at` giảm rồi `id` giảm.
  - `GET /catalog/products/{slug}` → `ProductOut`; không có hoặc đang ẩn → 404 `"Không tìm thấy sản phẩm"`.
  - `service.public_product(product: Product) -> ProductOut`.

- [x] **Step 1: Viết test thất bại** trong `tests/test_catalog_public.py`:
  - `test_list_shape_matches_frontend`: so bộ khóa của phần tử đầu với đúng 12 khóa trên; `sold_count == 0`, `images == []`.
  - `test_newest_first`.
  - `test_hidden_product_not_public`: PUT `is_active=False` → không có trong danh sách, chi tiết 404.
  - `test_hidden_category_dropped_from_product`: ẩn danh mục → sản phẩm vẫn hiện, `categories == []`.
  - `test_detail_by_slug_without_login`: đăng xuất rồi gọi vẫn 200.

- [x] **Step 2: Chạy** `uv run pytest tests/test_catalog_public.py -q` — Expected: FAIL.

- [x] **Step 3: Cài đặt.** Nạp `sizes`, `categories` bằng `selectinload` để không truy vấn theo từng sản phẩm.

- [x] **Step 4: Chạy** `uv run pytest -q` — Expected: tất cả pass.

- [x] **Step 5: Commit** `feat: public product catalog`

---

### Task 4: Ảnh sản phẩm

**Files:**
- Create: `app/catalog/images.py`, `alembic/versions/0006_product_images.py`, `tests/test_product_images.py`
- Modify: `app/catalog/{models,schemas,service,admin_router}.py`, `app/core/config.py`, `app/main.py`, `tests/conftest.py`, `.env.example`, `.gitignore` ở gốc (`backend/media/`), `pyproject.toml` (`uv add python-multipart`)

**Interfaces:**
- Consumes: `Product`, `ProductOut`, `AdminProductOut`, `create_product`.
- Produces:
  - `Settings.media_dir: Path` (mặc định `backend/media`), env `MEDIA_DIR`.
  - `detect_image_type(data: bytes) -> str | None`: nhận theo byte đầu, trả `"jpg"` (`FF D8 FF`), `"png"` (`89 50 4E 47 0D 0A 1A 0A`), `"webp"` (`RIFF`…`WEBP` ở byte 8–11), còn lại `None`.
  - `LocalImageStorage.save(data: bytes, ext: str) -> str` (tên `uuid4().hex + "." + ext`, ghi vào `media_dir/products/`), `.delete(filename) -> None` (không lỗi nếu đã mất), `.url(filename) -> str` = `{api_base_url}/media/products/{filename}`; `get_image_storage()` dependency.
  - `ProductImage(id, product_id FK cascade, filename str(80) unique, position int)`.
  - `POST /admin/products/{id}/images` (multipart, field `file`) → 201 `{id, url}`, thêm vào cuối.
  - `DELETE /admin/products/{id}/images/{image_id}` → 204, xóa cả file.
  - `PUT /admin/products/{id}/images/order` `{image_ids: list[int]}` → 200 `[{id, url}]`; không đúng bằng tập ảnh của mẫu → 422.
  - Lỗi: quá 5 MB → 413 `"Ảnh tối đa 5 MB"`; sai loại → 422 `"Chỉ nhận ảnh JPG, PNG hoặc WebP"`; đủ 8 ảnh → 409 `"Mỗi mẫu tối đa 8 ảnh"`.
  - `ProductOut.images` là URL theo `position`; `AdminProductOut.images: list[{id, url}]`.
  - `app.mount("/media", StaticFiles(directory=media_dir))`, `create_app` tạo thư mục nếu chưa có.
  - `tests/conftest.py`: fixture `autouse` `media_dir(tmp_path, monkeypatch)` đặt `get_settings().media_dir = tmp_path`, để test không ghi vào thư mục thật.

- [x] **Step 1: Viết test thất bại** trong `tests/test_product_images.py` (`PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32`, tương tự `JPG`, `WEBP`):
  - `test_upload_and_serve`: upload PNG → 201; `url` bắt đầu `http://localhost:8000/media/products/` và kết thúc `.png`; GET phần path trả 200 đúng byte; `GET /catalog/products` có URL đó.
  - `test_accepts_jpg_and_webp`.
  - `test_rejects_non_image_named_jpg` (`b"<html>"`, tên `a.jpg`, content-type `image/jpeg`) → 422, thư mục rỗng.
  - `test_rejects_over_5mb` (PNG header + đủ để vượt 5 × 1024 × 1024) → 413, thư mục rỗng; đúng 5 MB → 201.
  - `test_client_filename_ignored`: tên `"../../x.png"` → 201, mọi file tạo ra nằm trong `media_dir/products`.
  - `test_max_8_images`: ảnh thứ 9 → 409.
  - `test_reorder`: đảo thứ tự → public theo thứ tự mới; thiếu một id, thừa id lạ hoặc lặp id → 422.
  - `test_delete_removes_file`; xóa ảnh của sản phẩm khác qua id sản phẩm này → 404.
  - `test_admin_only`: upload bởi khách thường → 403, thư mục rỗng.

- [x] **Step 2: Chạy** `uv run pytest tests/test_product_images.py -q` — Expected: FAIL.

- [x] **Step 3: Cài đặt.** Đọc tối đa `5 MB + 1` byte để biết quá cỡ; chỉ ghi file sau khi mọi kiểm tra đạt; ghi DB lỗi thì xóa file vừa ghi.

- [x] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.

- [x] **Step 5: Commit** `feat: product images on local storage`

---

### Task 5: Giới hạn mỗi mẫu theo ngày

**Files:**
- Modify: `app/catalog/{models,schemas,service,router,admin_router}.py`
- Create: `alembic/versions/0007_product_day_limits.py`, `tests/test_product_limits.py`

**Interfaces:**
- Consumes: `Product.daily_limit`, `create_product`, `now_vn` (`app/core/shop_time.py`).
- Produces:
  - `ProductDayLimit(product_id FK cascade, date, limit int)`, khóa chính `(product_id, date)`.
  - `service.product_limits(db: Session, d: date) -> dict[int, int]` cho mọi mẫu đang bán (ghi đè nếu có, không thì mặc định). Plan đơn hàng dùng hàm này.
  - `GET /catalog/days/{date}/limits` → `{"date": "YYYY-MM-DD", "limits": {"<product_id>": n}}`.
  - `GET /admin/products/{id}/days` → `[{date, limit}]` từ hôm nay (giờ Việt Nam), tăng dần.
  - `PUT /admin/products/{id}/days/{date}` `{limit}` → 200 `{date, limit}`; `DELETE` cùng đường dẫn → 204, gọi lại vẫn 204.

- [ ] **Step 1: Viết test thất bại** trong `tests/test_product_limits.py`:
  - `test_default_limit`: mọi ngày trả `daily_limit`.
  - `test_override_one_day`: PUT `2099-02-14` = 10 → ngày đó 10, ngày 15 là 5; PUT lại 0 → 0.
  - `test_delete_restores_default`.
  - `test_hidden_product_absent`.
  - `test_list_upcoming_only`: ghi đè `2020-01-01` và `2099-02-14` → danh sách chỉ có 2099.
  - `test_invalid`: `limit` `-1`, `100_001`, thiếu → 422; sản phẩm lạ → 404; ngày `2099-13-01` → 422.
  - `test_admin_only`: khách thường PUT → 403.

- [ ] **Step 2: Chạy** `uv run pytest tests/test_product_limits.py -q` — Expected: FAIL.

- [ ] **Step 3: Cài đặt** (tên cột trong DB cho `limit` là `max_quantity`, vì `limit` là từ khóa SQL; thuộc tính Python và JSON vẫn là `limit`).

- [ ] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass.

- [ ] **Step 5: Commit** `feat: per-product daily limits with date overrides`

---

### Task 6: Yêu thích

**Files:**
- Create: `app/favorites/{__init__,models,router}.py`, `alembic/versions/0008_favorites.py`, `tests/test_favorites.py`
- Modify: `app/main.py`, `alembic/env.py`, `docs/TIEN-DO.md`

**Interfaces:**
- Consumes: `current_user` (`app/auth/deps.py`), `Product`, `create_product`.
- Produces (đều cần đăng nhập):
  - `Favorite(user_id FK cascade, product_id FK cascade, created_at)`, khóa chính `(user_id, product_id)`.
  - `GET /favorites` → `{"product_ids": [int]}`, chỉ mẫu đang bán, theo thứ tự thêm.
  - `PUT /favorites/{product_id}` → 204, lặp lại vẫn 204; mẫu không có hoặc đang ẩn → 404 `"Không tìm thấy sản phẩm"`.
  - `DELETE /favorites/{product_id}` → 204 kể cả khi chưa thích.
  - `POST /favorites/merge` `{"product_ids": list[str | int]}` (tối đa 500 phần tử) → 200 `{"product_ids": [...]}` sau khi gộp. Giao diện đang gửi chuỗi: chuỗi toàn chữ số thì đổi sang số; phần tử khác, số ngoài 1..2_147_483_647, mã không có hoặc đang ẩn thì bỏ qua.

- [ ] **Step 1: Viết test thất bại** trong `tests/test_favorites.py`:
  - `test_add_list_remove`, gồm PUT hai lần và DELETE hai lần.
  - `test_favorites_are_per_user`.
  - `test_merge_skips_junk_and_is_idempotent`: gửi `[str(a), str(a), "bo-hong-cu", "99999999999", 0, b]` → 200, `[a, b]`; gửi lại → vẫn `[a, b]`.
  - `test_merge_too_many`: 501 phần tử → 422.
  - `test_hidden_product`: thích rồi ẩn → không có trong `GET /favorites`, PUT → 404; bán lại → hiện lại.
  - `test_requires_login`: cả bốn endpoint → 401.

- [ ] **Step 2: Chạy** `uv run pytest tests/test_favorites.py -q` — Expected: FAIL.

- [ ] **Step 3: Cài đặt.** Thêm bằng `insert(...).on_conflict_do_nothing()` của PostgreSQL để hai yêu cầu cùng lúc không gây lỗi.

- [ ] **Step 4: Chạy** `uv run alembic upgrade head && uv run alembic check && uv run pytest -q` — Expected: tất cả pass. Khởi động `uv run uvicorn app.main:app --port 8000` và gọi `GET /catalog/products` → `[]`.

- [ ] **Step 5: Cập nhật** `docs/TIEN-DO.md` (bảng Backend sản phẩm xong, bảng "Các plan sắp tới", nhật ký).

- [ ] **Step 6: Commit** `feat: favorites with guest merge`

---

## Ghi chú cho plan nối giao diện (không làm ở plan này)

- API trả `id` là số, `snake_case`; lớp `api` của frontend đổi sang `String(id)` và `camelCase`.
- Mẫu chưa có ảnh trả `images: []`; giao diện cần ảnh giữ chỗ.
- `daily_limit` trong sản phẩm là mặc định; bước chọn ngày phải gọi `/catalog/days/{date}/limits`.
- Khi triển khai thật, đặt giới hạn kích thước yêu cầu ở reverse proxy (FastAPI nhận hết multipart trước khi kiểm tra quyền).
