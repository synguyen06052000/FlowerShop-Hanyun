import { useSyncExternalStore } from "react";
import type { Product, Size } from "@/shared/catalog/types";
import { createStore } from "@/shared/storage";

export type CartItem = { productId: string; sizeId: Size["id"]; qty: number };
export type CartLine = { product: Product; size: Size; qty: number; lineTotal: number };

export const MAX_QTY = 99;
const clamp = (qty: number) => Math.min(MAX_QTY, Math.max(1, Math.floor(qty)));

// Dữ liệu trong trình duyệt có thể cũ hoặc bị sửa: chỉ nhận mục đúng kiểu.
function parse(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is CartItem =>
        typeof item?.productId === "string" && typeof item.sizeId === "string" && Number.isFinite(item.qty),
    )
    .map(({ productId, sizeId, qty }) => ({ productId, sizeId, qty: clamp(qty) }));
}

const store = createStore("flowershop.cart", () => localStorage, parse);

const same = (item: CartItem, productId: string, sizeId: Size["id"]) =>
  item.productId === productId && item.sizeId === sizeId;

export function addToCart(added: CartItem): void {
  const items = store.get();
  const exists = items.some((item) => same(item, added.productId, added.sizeId));
  store.set(
    exists
      ? items.map((item) =>
          same(item, added.productId, added.sizeId) ? { ...item, qty: clamp(item.qty + added.qty) } : item,
        )
      : [...items, { ...added, qty: clamp(added.qty) }],
  );
}

export function setQty(productId: string, sizeId: Size["id"], qty: number): void {
  store.set(store.get().map((item) => (same(item, productId, sizeId) ? { ...item, qty: clamp(qty) } : item)));
}

export function removeFromCart(productId: string, sizeId: Size["id"]): void {
  store.set(store.get().filter((item) => !same(item, productId, sizeId)));
}

export function clearCart(): void {
  store.set([]);
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(store.subscribe, store.get);
}

/** Ghép giỏ với dữ liệu hiện tại; bỏ mục không còn bán, giá luôn lấy mới. */
export function resolveCart(items: CartItem[], products: Product[]): CartLine[] {
  return items.flatMap(({ productId, sizeId, qty }) => {
    const product = products.find((p) => p.id === productId);
    const size = product?.sizes.find((s) => s.id === sizeId);
    return product && size ? [{ product, size, qty, lineTotal: size.price * qty }] : [];
  });
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}
