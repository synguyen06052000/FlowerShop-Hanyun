import { resolveCart, type CartItem } from "@/shared/cart/cart";
import { getDailyLimits, listProducts } from "@/shared/catalog/api";
import type { DeliveryDraft, OrdererDraft } from "@/shared/checkout/draft";
import { orderTotals } from "@/shared/checkout/pricing";
import { checkSchedule, deliverySchema, ordererSchema } from "@/shared/checkout/validation";
import { getFullDates, SHOP } from "@/shared/shop/api";
import { createStore } from "@/shared/storage";
import { paymentDeadline } from "@/shared/time/orderRules";
import { shopTime } from "@/shared/time/shopTime";

export type OrderInput = { items: CartItem[]; delivery: DeliveryDraft; orderer: OrdererDraft };

export type Order = {
  code: string;
  placedAt: string;
  paymentDeadline: string;
  delivery: DeliveryDraft;
  orderer: OrdererDraft;
  lines: { name: string; sizeName: string; qty: number; price: number }[];
  totals: ReturnType<typeof orderTotals>;
  /** số tiền cần chuyển khoản ngay */
  payNow: number;
};

export class OrderRejectedError extends Error {}

// Dữ liệu mẫu: đơn nằm trong trình duyệt cho đến khi có backend.
const orders = createStore("flowershop.orders", () => localStorage, (raw) =>
  Array.isArray(raw) ? (raw.filter((order) => typeof order?.code === "string") as Order[]) : [],
);

export async function createOrder(input: OrderInput): Promise<Order> {
  const [products, fullDates] = await Promise.all([listProducts(), getFullDates()]);
  const lines = resolveCart(input.items, products);
  if (lines.length === 0) throw new OrderRejectedError("Giỏ hàng đang trống.");

  const delivery = deliverySchema.safeParse(input.delivery);
  if (!delivery.success) throw new OrderRejectedError(delivery.error.issues[0].message);
  const orderer = ordererSchema.safeParse(input.orderer);
  if (!orderer.success) throw new OrderRejectedError(orderer.error.issues[0].message);

  const limits = await getDailyLimits(delivery.data.date);
  const now = shopTime();
  const problem = checkSchedule(delivery.data.date, delivery.data.time, {
    lines,
    hours: SHOP.deliveryHours,
    fullDates,
    now,
    limits,
  });
  if (problem) throw new OrderRejectedError(problem.message);

  const placed = orders.get();
  const prefix = `HY${now.format("YYMMDD")}`;
  const sequence = placed.filter((order) => order.code.startsWith(prefix)).length + 1;
  const totals = orderTotals(lines, SHOP.shippingFee);
  const order: Order = {
    code: `${prefix}${String(sequence).padStart(2, "0")}`,
    placedAt: now.toISOString(),
    paymentDeadline: paymentDeadline(now, SHOP.workingHours).toISOString(),
    delivery: delivery.data,
    orderer: orderer.data,
    lines: lines.map(({ product, size, qty }) => ({ name: product.name, sizeName: size.name, qty, price: size.price })),
    totals,
    payNow: orderer.data.payMode === "full" ? totals.total : totals.deposit,
  };
  orders.set([...placed, order]);
  return order;
}

export async function getOrder(code: string): Promise<Order | null> {
  return orders.get().find((order) => order.code === code) ?? null;
}
