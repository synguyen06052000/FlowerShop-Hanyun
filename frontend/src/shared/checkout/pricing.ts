import type { CartLine } from "@/shared/cart/cart";

export function orderTotals(lines: CartLine[], shippingFee: number) {
  const flowers = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const shipping = lines.length > 0 ? shippingFee : 0;
  const total = flowers + shipping;
  // 30% làm tròn đến đồng, đúng công thức của server; tránh số thực để khỏi lệch 1 đồng.
  const deposit = Math.floor((total * 3 + 5) / 10);
  return { flowers, shipping, total, deposit, remaining: total - deposit };
}

export type OrderTotals = ReturnType<typeof orderTotals>;
