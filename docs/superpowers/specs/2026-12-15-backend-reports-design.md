# Backend báo cáo và Dashboard — Thiết kế

Plan "Backend 6" trong [backend-design](2026-12-14-backend-design.md). Chỉ có API đọc cho admin; giao diện Dashboard và Báo cáo làm ở plan frontend sau (mockup: `docs/UI/ban-cuoi/dashboard_qu_n_tr_admin_hanyun`, `b_o_c_o_admin_hanyun`).

## Mục đích

Chủ tiệm nhìn được tình hình đơn và tiền mà không phải cộng tay: đơn cần xử lý hôm nay, doanh thu, đã thu / còn phải thu / đã hoàn, sản phẩm bán chạy.

## Đã chốt với người dùng

- Chỉ làm backend; giao diện làm sau.
- Cách A: truy vấn tổng hợp trực tiếp trên `orders`, `order_lines`, `payments`. Không bảng tổng hợp, không lưu số riêng.
- Hai nhóm API: `GET /admin/dashboard` (ảnh chụp hiện tại) và `GET /admin/reports/*` (khoảng thời gian tùy chọn).
- Thêm lọc theo khoảng ngày giao cho `GET /admin/orders` (cho Calendar giao hàng sau này).

## Định nghĩa số liệu (theo overview §10)

- **Doanh thu** = tổng `orders.total` (gồm phí giao) của đơn `hoan_thanh`, tính theo `delivery_date`.
- **Đã thu / đã hoàn** = tổng dòng sổ `thu` / `hoan`, tính theo ngày (giờ Việt Nam) của `recorded_at`.
- **Còn phải thu** = tổng `outstanding` của mọi đơn chưa hủy; **cần hoàn** = tổng `refund_due` của đơn đã hủy. Đây là ảnh chụp tại thời điểm gọi, không phụ thuộc khoảng thời gian. Công thức giống `payments.rules.summarize` (có test đối chiếu).
- **Bán chạy** = tổng `qty` trong dòng đơn của đơn không `da_huy`, theo `delivery_date`; kèm giá trị `unit_price × qty`.
- Mọi ranh giới ngày, tháng, năm cắt theo múi giờ `Asia/Ho_Chi_Minh`.

## API

Tất cả dùng `require_admin`; sai dạng → 422.

### `GET /admin/dashboard`

```
{
  "as_of": "2026-12-14T15:00:00+07:00",
  "delivery_today": {"total": 18, "done": 12},       // đơn giao hôm nay, không tính đã hủy
  "open_by_status": {"cho_xac_nhan": 5, "da_xac_nhan": 9, "dang_chuan_bi": 7, "dang_giao": 4},  // mọi ngày giao
  "last_7_days": {"hoan_thanh": 64, "da_huy": 3},    // theo ngày giao, 7 ngày kết thúc hôm nay
  "revenue": {"today": 14850000, "yesterday": 13200000, "month": 186400000},
  "cashflow_month": {"paid": 142300000, "refunded": 5200000, "refund_count": 4},
  "receivable": {"outstanding": 38900000, "refund_due": 0},
  "revenue_7_days": [{"date": "2026-12-08", "revenue": 9200000}, ...],   // đủ 7 ngày, ngày trống = 0
  "expiring": [{"id": 1, "code": "HY-...", "orderer_name": "...", "amount_due": 890000, "payment_deadline": "...", "seconds_left": 1080}],
  "top_products_month": [{"product_id": 1, "name": "...", "qty": 62, "revenue": 40300000}]
}
```

- `expiring`: đơn `cho_xac_nhan` chưa có dòng thu nào, hạn sớm nhất trước, tối đa 5. `amount_due` = `total` nếu `pay_mode = full`, ngược lại `deposit_amount`. `seconds_left` không âm (đơn quá hạn chưa kịp quét thì 0).
- `top_products_month`: tối đa 5, tháng hiện tại.

### `GET /admin/reports/summary?granularity=day|month|year&from=YYYY-MM-DD&to=YYYY-MM-DD`

```
{
  "granularity": "day", "from": "...", "to": "...",
  "rows": [{"period": "2026-12-14", "orders_done": 12, "revenue": 14850000, "paid": 11420000, "refunded": 0}, ...],
  "totals": {"orders_done": 142, "revenue": 186400000, "paid": 142300000, "refunded": 5200000, "net_cashflow": 137100000},
  "receivable": {"outstanding": 38900000, "refund_due": 0}
}
```

- `period`: `YYYY-MM-DD`, `YYYY-MM` hoặc `YYYY`. Mọi kỳ trong khoảng đều có dòng, kỳ trống bằng 0, sắp tăng dần.
- `from`/`to` gồm cả hai đầu; mặc định `to` = hôm nay, `from` = 6 ngày trước (day) / đầu tháng 11 tháng trước (month) / đầu năm 4 năm trước (year). `from > to` hoặc quá dài (day > 366 ngày, month > 60 tháng, year > 20 năm) → 422.
- `receivable` là ảnh chụp hiện tại, không đổi theo khoảng.

### `GET /admin/reports/top-products?from=&to=&limit=`

```
{"from": "...", "to": "...", "total_qty": 190,
 "items": [{"product_id": 1, "name": "...", "qty": 62, "share": 0.33, "revenue": 40300000}]}
```

`limit` 1–50, mặc định 10; khoảng tối đa 20 năm (như báo cáo năm). Mặc định `from` = đầu tháng này, `to` = hôm nay. `share` = `qty / total_qty` (cả khoảng, không chỉ phần `limit`), làm tròn 4 số lẻ. `name` lấy từ dòng đơn (`product_name`, đã chép lúc đặt) của dòng mới nhất của sản phẩm. Hòa số lượng thì xếp theo `product_id`.

### `GET /admin/orders` — thêm `delivery_from`, `delivery_to`

Lọc `delivery_date` trong khoảng (gồm hai đầu). Dùng chung với `date` thì 422. Các tham số cũ giữ nguyên.

## Quyết định của Claude (người dùng có thể sửa)

- Doanh thu gồm phí giao, vì đó là `total` của đơn.
- "Bán chạy" theo ngày giao (cùng gốc với doanh thu), không theo ngày đặt.
- Dashboard tách "đơn đang mở" (mọi ngày giao) với "hoàn thành/hủy 7 ngày" để mỗi con số có một nghĩa; mockup lẫn "tuần" với trạng thái hiện tại.
- Không làm "% đúng giờ" của mockup: chưa lưu thời điểm giao thực tế.
- Thêm chỉ mục `payments.recorded_at` (migration 0012). Không thêm bảng.
- Module mới `app/reports` (router, schemas, service); `GET /admin/orders` sửa tại chỗ trong `app/orders`.

## Không làm

Giao diện; xuất file; báo cáo theo khách hàng; giờ giao thực tế; bảng tổng hợp hoặc cache; số liệu theo người ghi sổ.

## Rủi ro cần kiểm

- Lệch múi giờ: giao dịch 23:30 ngày 31 (giờ VN) phải tính vào ngày 31, không vào ngày 1 (UTC).
- Tổng "còn phải thu" của dashboard phải bằng tổng `payment.outstanding` của danh sách đơn (cùng một công thức).
- Đơn hủy không vào bán chạy; đơn hủy đã có thu không vào "còn phải thu" mà vào "cần hoàn".
