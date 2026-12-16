import { Flower2, Search } from "lucide-react";
import { useSearchParams } from "react-router";
import ProductCard from "@/customer/components/ProductCard";
import QueryState from "@/customer/components/QueryState";
import { btnOutline, container, field } from "@/customer/styles";
import { cn } from "@/lib/utils";
import { applyFilter, parseFilter } from "@/shared/catalog/filter";
import { useCategories, useProducts } from "@/shared/catalog/queries";

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const filter = parseFilter(params);
  const products = useProducts();
  const { data: categories = [] } = useCategories();

  const update = (key: string, value: string | null, replace = false) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    // flushSync để con trỏ trong ô tìm kiếm không nhảy khi gõ.
    setParams(next, { replace, flushSync: true, preventScrollReset: true });
  };

  return (
    <div className={cn(container, "flex flex-col gap-4 py-6")}>
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold">Bộ sưu tập hoa bó đặt trước</h1>
          <p className="text-sm text-muted-foreground">
            Chọn mẫu hoa theo dịp, kích thước và đặt trước ít nhất 24 giờ để tiệm chuẩn bị cành tươi nhất.
          </p>
        </div>
        {products.data && (
          <p role="status" className="text-sm text-muted-foreground">
            Hiển thị {applyFilter(products.data, filter).length} mẫu hoa
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            aria-label="Tìm theo tên bó hoa"
            placeholder="Tìm theo tên bó hoa (vd: Hồng, Tulip, Mẫu đơn)..."
            value={filter.q}
            onChange={(e) => update("q", e.target.value, true)}
            className={cn(field, "w-full pl-9")}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0">Khoảng giá</span>
          <select
            value={filter.price}
            onChange={(e) => update("gia", e.target.value === "all" ? null : e.target.value)}
            className={cn(field, "flex-1")}
          >
            <option value="all">Tất cả mức giá</option>
            <option value="under600">Dưới 600.000đ</option>
            <option value="600to900">600.000đ – 900.000đ</option>
            <option value="over900">Trên 900.000đ</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0">Sắp xếp</span>
          <select
            value={filter.sort}
            onChange={(e) => update("sap-xep", e.target.value === "bestseller" ? null : e.target.value)}
            className={cn(field, "flex-1")}
          >
            <option value="bestseller">Bán chạy nhất</option>
            <option value="newest">Mới nhất</option>
            <option value="price-asc">Giá tăng dần</option>
            <option value="price-desc">Giá giảm dần</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ slug: null, name: "Tất cả" }, ...categories].map((category) => {
          const pressed = filter.category === category.slug;
          return (
            <button
              key={category.name}
              type="button"
              aria-pressed={pressed}
              onClick={() => update("danh-muc", category.slug)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium",
                pressed ? "border-link bg-primary" : "border-border bg-card hover:bg-muted",
              )}
            >
              {category.name}
            </button>
          );
        })}
      </div>

      <QueryState query={products}>
        {(list) => {
          const visible = applyFilter(list, filter);
          return (
            <>
              {visible.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-4 py-12 text-center">
                  <Flower2 className="size-8 text-link" aria-hidden />
                  <h2 className="font-heading text-xl font-semibold">Không tìm thấy mẫu hoa phù hợp</h2>
                  <p className="max-w-prose text-sm text-muted-foreground">
                    Thử xóa bộ lọc hoặc đổi từ khóa tìm kiếm khác để xem toàn bộ bộ sưu tập hoa bó tại Hanyun.
                  </p>
                  <button type="button" className={btnOutline} onClick={() => setParams({}, { preventScrollReset: true })}>
                    Xem tất cả mẫu hoa
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {visible.map((product) => (
                    <ProductCard key={product.id} product={product} heading="h2" />
                  ))}
                </div>
              )}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
