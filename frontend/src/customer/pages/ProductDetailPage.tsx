import { Clock, Flower2, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import FavoriteButton from "@/customer/components/FavoriteButton";
import QtyStepper from "@/customer/components/QtyStepper";
import QueryState from "@/customer/components/QueryState";
import { btnPrimary, container } from "@/customer/styles";
import { cn } from "@/lib/utils";
import { addToCart, MAX_QTY } from "@/shared/cart/cart";
import { useCategories, useProduct } from "@/shared/catalog/queries";
import type { Product, Size } from "@/shared/catalog/types";
import { formatVnd } from "@/shared/format";
import { useShop } from "@/shared/shop/queries";
import NotFoundPage from "./NotFoundPage";

export default function ProductDetailPage() {
  const { slug = "" } = useParams();
  const query = useProduct(slug);
  return (
    <QueryState query={query}>
      {/* key: đổi sản phẩm thì bỏ lựa chọn cũ */}
      {(product) => (product ? <Detail key={product.id} product={product} /> : <NotFoundPage />)}
    </QueryState>
  );
}

function Detail({ product }: { product: Product }) {
  const { data: categories = [] } = useCategories();
  const [photo, setPhoto] = useState(0);
  const [sizeId, setSizeId] = useState<Size["id"]>("vua");
  const [qty, setQty] = useState(1);
  // số bó vừa thêm được; null khi chưa bấm
  const [added, setAdded] = useState<number | null>(null);
  const size = product.sizes.find((s) => s.id === sizeId) ?? product.sizes[0];
  const { open, close } = useShop().deliveryHours;

  return (
    <div className={cn(container, "flex flex-col gap-4 py-4")}>
      <nav aria-label="Đường dẫn" className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        <Link to="/" className="hover:underline">Trang chủ</Link>
        <span aria-hidden>/</span>
        <Link to="/mau-hoa" className="hover:underline">Mẫu hoa</Link>
        <span aria-hidden>/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <img
            src={product.images[photo]}
            alt={`${product.name} — góc chính`}
            className="aspect-[4/5] w-full rounded-xl border border-border object-cover"
          />
          {product.images.length > 1 && (
            <div className="grid grid-cols-3 gap-3">
              {product.images.map((src, index) => (
                <button
                  key={src}
                  type="button"
                  aria-label={`Xem ảnh ${index + 1}`}
                  aria-pressed={index === photo}
                  onClick={() => setPhoto(index)}
                  className={cn(
                    "aspect-square overflow-hidden rounded-lg border",
                    index === photo ? "border-2 border-link" : "border-border",
                  )}
                >
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {categories
                .filter((c) => product.categories.includes(c.slug))
                .map((c) => (
                  <span key={c.slug} className="rounded-full border border-border bg-card px-3 py-1 text-xs">{c.name}</span>
                ))}
            </div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="font-heading text-3xl font-semibold text-balance">{product.name}</h1>
              <FavoriteButton productId={product.id} />
            </div>
            <p data-testid="price" className="font-mono text-2xl font-semibold text-link tabular-nums">
              {formatVnd(size.price)}
            </p>
            <p className="flex gap-2 rounded-lg border border-border bg-card p-3 text-sm">
              <Flower2 className="size-4 shrink-0 text-tertiary" aria-hidden />
              <span><strong>Loại hoa:</strong> {product.flowers}</span>
            </p>
            <p className="text-sm text-muted-foreground">{product.description}</p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold">Chọn kích thước</h2>
              <span className="text-xs text-muted-foreground">{size.note}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {product.sizes.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={option.id === size.id}
                  onClick={() => {
                    setSizeId(option.id);
                    setAdded(null);
                  }}
                  className={cn(
                    "flex flex-col items-center rounded-lg border px-2 py-3",
                    option.id === size.id ? "border-2 border-link bg-muted" : "border-border bg-card",
                  )}
                >
                  <span className="text-sm font-semibold">{option.name}</span>
                  <span className="font-mono text-xs tabular-nums">{formatVnd(option.price)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <QtyStepper
              label="Số lượng"
              value={qty}
              onChange={(next) => {
                setQty(next);
                setAdded(null);
              }}
            />
            <button
              type="button"
              className={cn(btnPrimary, "flex-1")}
              onClick={() => {
                setAdded(addToCart({ productId: product.id, sizeId: size.id, qty }));
              }}
            >
              <ShoppingBag className="size-4" aria-hidden />
              Thêm vào giỏ hàng
            </button>
          </div>
          {added !== null && (
            <p role="status" className={cn("text-sm", added === qty ? "text-success" : "text-destructive")}>
              <span>
                {added === qty
                  ? "Đã thêm vào giỏ hàng"
                  : added === 0
                    ? `Giỏ đã có tối đa ${MAX_QTY} bó cho kích thước này.`
                    : `Chỉ thêm được ${added} bó, giỏ tối đa ${MAX_QTY} bó cho mỗi kích thước.`}
              </span>{" "}
              · <Link to="/gio-hang" className="font-medium underline">Xem giỏ</Link>
            </p>
          )}

          <p className="flex gap-2 rounded-lg bg-muted p-3 text-sm">
            <Clock className="size-4 shrink-0 text-link" aria-hidden />
            <span>
              Sản phẩm đặt trước: cần chọn ngày nhận cách hiện tại ít nhất <strong>24 giờ</strong> trong khung{" "}
              <strong>{open} – {close}</strong>.
            </span>
          </p>
        </section>
      </div>
    </div>
  );
}
