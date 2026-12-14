import { act, renderHook } from "@testing-library/react";
import { PRODUCTS } from "@/shared/catalog/mockCatalog";
import { addToCart, cartCount, clearCart, removeFromCart, resolveCart, setQty, useCart } from "./cart";

const A = "hong-pastel-ban-mai";
const KEY = "flowershop.cart";

beforeEach(() => localStorage.clear());

const cart = () => renderHook(() => useCart());

test("adding the same product and size accumulates, sizes stay separate", () => {
  const { result } = cart();
  act(() => {
    addToCart({ productId: A, sizeId: "vua", qty: 1 });
    addToCart({ productId: A, sizeId: "vua", qty: 2 });
    addToCart({ productId: A, sizeId: "lon", qty: 1 });
  });
  expect(result.current).toEqual([
    { productId: A, sizeId: "vua", qty: 3 },
    { productId: A, sizeId: "lon", qty: 1 },
  ]);
});

test("quantity is kept between 1 and 99", () => {
  const { result } = cart();
  act(() => addToCart({ productId: A, sizeId: "vua", qty: 98 }));
  act(() => addToCart({ productId: A, sizeId: "vua", qty: 5 }));
  expect(result.current[0].qty).toBe(99);
  act(() => setQty(A, "vua", 1000));
  expect(result.current[0].qty).toBe(99);
  act(() => setQty(A, "vua", 0));
  expect(result.current[0].qty).toBe(1);
});

test("remove and clear", () => {
  const { result } = cart();
  act(() => {
    addToCart({ productId: A, sizeId: "vua", qty: 1 });
    addToCart({ productId: A, sizeId: "lon", qty: 1 });
    removeFromCart(A, "vua");
  });
  expect(result.current.map((i) => i.sizeId)).toEqual(["lon"]);
  act(() => clearCart());
  expect(result.current).toEqual([]);
});

test("broken stored items are dropped and odd quantities clamped", () => {
  const item = (qty: unknown, sizeId = "vua") => ({ productId: A, sizeId, qty });
  localStorage.setItem(KEY, JSON.stringify([item(-1, "nho"), item(1.5, "vua"), item("2"), item(1000, "lon"), null, "x"]));
  expect(cart().result.current).toEqual([item(1, "nho"), item(1, "vua"), item(99, "lon")]);
  localStorage.setItem(KEY, "{hỏng");
  expect(cart().result.current).toEqual([]);
});

test("resolveCart drops products or sizes that no longer exist", () => {
  const lines = resolveCart(
    [
      { productId: A, sizeId: "vua", qty: 2 },
      { productId: "da-xoa", sizeId: "vua", qty: 1 },
      { productId: A, sizeId: "xl" as "vua", qty: 1 },
    ],
    PRODUCTS,
  );
  expect(lines).toHaveLength(1);
  expect(lines[0].lineTotal).toBe(1_300_000);
  expect(cartCount(lines)).toBe(2);
});
