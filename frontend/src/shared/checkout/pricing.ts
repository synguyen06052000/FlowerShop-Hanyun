import type { CartLine } from "@/shared/cart/cart";

export const DEPOSIT_RATE = 0.3;

export function orderTotals(lines: CartLine[], shippingFee: number) {
  const flowers = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const shipping = lines.length > 0 ? shippingFee : 0;
  const total = flowers + shipping;
  const deposit = Math.round(total * DEPOSIT_RATE);
  return { flowers, shipping, total, deposit, remaining: total - deposit };
}

export type OrderTotals = ReturnType<typeof orderTotals>;
