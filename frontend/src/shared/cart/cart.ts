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

const changeListeners = new Set<() => void>();

/** Gọi mỗi khi giỏ được sửa trong tab này. */
export function onCartChange(listener: () => void): void {
  changeListeners.add(listener);
}

function save(items: CartItem[]): void {
  store.set(items);
  changeListeners.forEach((listener) => listener());
}

const same = (item: CartItem, productId: string, sizeId: Size["id"]) =>
  item.productId === productId && item.sizeId === sizeId;

/** Trả về số bó thực sự thêm được: mỗi mục tối đa MAX_QTY. */
export function addToCart(added: CartItem): number {
  const items = store.get();
  const current = items.find((item) => same(item, added.productId, added.sizeId));
  const before = current?.qty ?? 0;
  const after = clamp(before + added.qty);
  save(
    current
      ? items.map((item) => (item === current ? { ...item, qty: after } : item))
      : [...items, { ...added, qty: after }],
  );
  return after - before;
}

export function setQty(productId: string, sizeId: Size["id"], qty: number): void {
  save(store.get().map((item) => (same(item, productId, sizeId) ? { ...item, qty: clamp(qty) } : item)));
}

export function removeFromCart(productId: string, sizeId: Size["id"]): void {
  save(store.get().filter((item) => !same(item, productId, sizeId)));
}

export function clearCart(): void {
  save([]);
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
