import { ArrowRight, Trash2 } from "lucide-react";
import { Link } from "react-router";
import QtyStepper from "@/customer/components/QtyStepper";
import QueryState from "@/customer/components/QueryState";
import CheckoutLayout from "@/customer/layout/CheckoutLayout";
import OrderSummary from "@/customer/layout/OrderSummary";
import { btnPrimary, card } from "@/customer/styles";
import { cartCount, removeFromCart, resolveCart, setQty, useCart, type CartLine } from "@/shared/cart/cart";
import { useProducts } from "@/shared/catalog/queries";
import { overDailyLimit } from "@/shared/checkout/validation";
import { formatVnd } from "@/shared/format";
import { useShopConfig } from "@/shared/shop/queries";

export default function CartPage() {
  const items = useCart();
  const products = useProducts();
  const count = products.data ? cartCount(resolveCart(items, products.data)) : undefined;

  return (
    <CheckoutLayout
      step={1}
      title="Giỏ hàng"
      back={{ to: "/mau-hoa", label: "Tiếp tục chọn hoa" }}
      subtitle={count ? `${count} bó hoa • Hỗ trợ đặt không cần tài khoản` : undefined}
    >
      <QueryState query={products}>{(list) => <Cart lines={resolveCart(items, list)} />}</QueryState>
    </CheckoutLayout>
  );
}

function Cart({ lines }: { lines: CartLine[] }) {
  if (lines.length === 0) {
    return (
      <div className={`${card} flex flex-col items-center gap-3 py-12 text-center`}>
        <h1 className="font-heading text-2xl font-semibold">Giỏ hàng đang trống</h1>
        <p className="text-sm text-muted-foreground">Chọn một bó hoa để bắt đầu đặt trước.</p>
        <Link to="/mau-hoa" className={btnPrimary}>Chọn mẫu hoa</Link>
      </div>
    );
  }

  return <CartBody lines={lines} />;
}

function CartBody({ lines }: { lines: CartLine[] }) {
  const config = useShopConfig();
  return <QueryState query={config}>{({ shippingFee }) => <CartDetail lines={lines} shippingFee={shippingFee} />}</QueryState>;
}

function CartDetail({ lines, shippingFee }: { lines: CartLine[]; shippingFee: number }) {
  const over = overDailyLimit(lines);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <section className={`${card} flex flex-col gap-3 lg:col-span-7`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h1 className="text-base font-semibold">Danh sách bó hoa trong đơn</h1>
          <span className="rounded-full bg-tertiary-container px-3 py-1 text-xs font-medium text-on-tertiary-container">
            {cartCount(lines)} bó hoa
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {lines.map(({ product, size, qty, lineTotal }) => {
            const name = `${product.name} ${size.name}`;
            return (
              <li key={`${product.id}-${size.id}`} className="flex items-start gap-3 rounded-lg border border-border bg-muted p-3">
                <img src={product.images[0]} alt="" className="h-20 w-16 shrink-0 rounded-md object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-lg font-semibold">{product.name}</h2>
                    <button
                      type="button"
                      aria-label={`Xóa ${name}`}
                      onClick={() => removeFromCart(product.id, size.id)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-destructive hover:underline"
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Xóa
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {size.name} • Đơn giá {formatVnd(size.price)}
                  </p>
                  {over.some((item) => item.product === product) && (
                    <p className="text-xs text-destructive">
                      Ngày thường tiệm nhận tối đa {product.dailyLimit} bó mẫu này.
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <QtyStepper label={`Số lượng ${name}`} value={qty} onChange={(next) => setQty(product.id, size.id, next)} />
                    <span className="font-mono text-sm font-semibold tabular-nums">{formatVnd(lineTotal)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="lg:col-span-5">
        <OrderSummary lines={lines} shippingFee={shippingFee}>
          <Link to="/dat-hang/giao-hang" className={btnPrimary}>
            Tiếp tục
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </OrderSummary>
      </div>
    </div>
  );
}
