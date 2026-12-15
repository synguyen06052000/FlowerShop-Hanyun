import { addToCart, clearCart, resolveCart } from "@/shared/cart/cart";
import { listProducts } from "@/shared/catalog/api";
import { orderTotals } from "@/shared/checkout/pricing";
import { createOrder } from "@/shared/orders/api";

/** Đặt một đơn mẫu qua API giả (3 bó, giao 16/12 lúc 09:00, người đặt Thu Hà). */
export async function placeSampleOrder(payMode: "deposit" | "full" = "deposit") {
  clearCart();
  addToCart({ productId: "1", sizeId: "vua", qty: 1 });
  addToCart({ productId: "2", sizeId: "nho", qty: 1 });
  addToCart({ productId: "3", sizeId: "lon", qty: 1 });
  const lines = resolveCart(JSON.parse(localStorage.getItem("flowershop.cart")!), await listProducts());
  return createOrder({
    requestId: crypto.randomUUID(),
    lines,
    delivery: { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
    orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode },
    expectedTotal: orderTotals(lines, 30_000).total,
  });
}
