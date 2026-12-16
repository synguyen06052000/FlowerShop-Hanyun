import { ApiError, apiFetch } from "@/shared/api/client";
import type { CartLine } from "@/shared/cart/cart";
import type { DeliveryDraft, OrdererDraft } from "@/shared/checkout/draft";

export type OrderInput = {
  /** Một mã cho mỗi lần đặt; gửi lại cùng mã thì server trả lại đơn cũ. */
  requestId: string;
  lines: CartLine[];
  delivery: DeliveryDraft;
  orderer: OrdererDraft;
  /** Tổng khách đã thấy; lệch với server thì server từ chối. */
  expectedTotal: number;
};

export type Order = {
  code: string;
  /** Bí mật dùng trên đường dẫn xem đơn. */
  token: string;
  status: string;
  placedAt: string;
  paymentDeadline: string;
  delivery: DeliveryDraft;
  orderer: Omit<OrdererDraft, "payMode">;
  payMode: OrdererDraft["payMode"];
  lines: { name: string; sizeName: string; qty: number; price: number }[];
  totals: { flowers: number; shipping: number; total: number; deposit: number; remaining: number };
  /** số tiền cần chuyển khoản ngay */
  payNow: number;
  bank: { name: string; accountNumber: string; accountHolder: string };
  /** server cho phép khách hủy lúc này */
  canCancel: boolean;
  /** các mốc trạng thái, cũ trước */
  timeline: { status: string; at: string }[];
  /** tính từ sổ thu chi của tiệm */
  payment: { paid: number; refunded: number; outstanding: number; refundDue: number; status: string };
};

/** Server từ chối đơn vì lý do nghiệp vụ; `message` là câu để hiện cho khách. */
export class OrderRejectedError extends Error {}

type ApiOrder = {
  code: string;
  token: string;
  status: string;
  placed_at: string;
  payment_deadline: string;
  delivery: DeliveryDraft;
  orderer: Omit<OrdererDraft, "payMode">;
  lines: { product_name: string; size_name: string; unit_price: number; qty: number }[];
  totals: { items_total: number; shipping_fee: number; total: number; deposit_amount: number };
  pay_mode: OrdererDraft["payMode"];
  pay_now: number;
  bank: { name: string; account_number: string; account_holder: string };
  can_cancel: boolean;
  timeline: { status: string; at: string }[];
  payment: { paid: number; refunded: number; outstanding: number; refund_due: number; status: string };
};

function toOrder(order: ApiOrder): Order {
  const { totals } = order;
  return {
    code: order.code,
    token: order.token,
    status: order.status,
    placedAt: order.placed_at,
    paymentDeadline: order.payment_deadline,
    delivery: order.delivery,
    orderer: order.orderer,
    payMode: order.pay_mode,
    lines: order.lines.map((line) => ({
      name: line.product_name,
      sizeName: line.size_name,
      qty: line.qty,
      price: line.unit_price,
    })),
    totals: {
      flowers: totals.items_total,
      shipping: totals.shipping_fee,
      total: totals.total,
      deposit: totals.deposit_amount,
      remaining: totals.total - totals.deposit_amount,
    },
    payNow: order.pay_now,
    bank: {
      name: order.bank.name,
      accountNumber: order.bank.account_number,
      accountHolder: order.bank.account_holder,
    },
    canCancel: order.can_cancel,
    timeline: order.timeline,
    payment: {
      paid: order.payment.paid,
      refunded: order.payment.refunded,
      outstanding: order.payment.outstanding,
      refundDue: order.payment.refund_due,
      status: order.payment.status,
    },
  };
}

/** UUID v4; trình duyệt không có `crypto.randomUUID` (trang http) thì tự ghép từ số ngẫu nhiên. */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function createOrder(input: OrderInput): Promise<Order> {
  const { payMode, ...orderer } = input.orderer;
  const body = {
    request_id: input.requestId,
    items: input.lines.map(({ product, size, qty }) => ({ product_id: Number(product.id), size: size.id, qty })),
    delivery: input.delivery,
    orderer,
    pay_mode: payMode,
    expected_total: input.expectedTotal,
  };
  try {
    return toOrder(await apiFetch<ApiOrder>("/orders", { method: "POST", body: JSON.stringify(body) }));
  } catch (error) {
    const detail = error instanceof ApiError ? (error.body as { detail?: unknown } | undefined)?.detail : undefined;
    if (error instanceof ApiError && error.status === 409 && typeof detail === "string") {
      throw new OrderRejectedError(detail);
    }
    throw error;
  }
}

export async function getOrderByToken(token: string): Promise<Order | null> {
  try {
    return toOrder(await apiFetch<ApiOrder>(`/orders/by-token/${encodeURIComponent(token)}`));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Không có đơn nào khớp mã và thông tin liên hệ (backend không nói sai ở đâu). */
export class OrderNotFoundError extends Error {}

/** Khách hay gõ `#hy…` hoặc thừa khoảng trắng; backend chỉ so khớp đúng mã viết hoa. */
export function normalizeOrderCode(raw: string): string {
  return raw.replace(/[#\s]/g, "").toUpperCase();
}

export async function lookupOrder(code: string, contact: string): Promise<Order> {
  try {
    const body = { code: normalizeOrderCode(code), contact: contact.trim() };
    return toOrder(await apiFetch<ApiOrder>("/orders/lookup", { method: "POST", body: JSON.stringify(body) }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) throw new OrderNotFoundError();
    throw error;
  }
}

/** Khách hủy đơn bị từ chối (quá hạn, đơn đã đổi trạng thái); `message` là câu của backend. */
export class CancelRejectedError extends Error {}

export async function cancelOrder(token: string): Promise<Order> {
  try {
    return toOrder(await apiFetch<ApiOrder>(`/orders/by-token/${encodeURIComponent(token)}/cancel`, { method: "POST" }));
  } catch (error) {
    const detail = error instanceof ApiError ? (error.body as { detail?: unknown } | undefined)?.detail : undefined;
    if (error instanceof ApiError && error.status === 409 && typeof detail === "string") {
      throw new CancelRejectedError(detail);
    }
    throw error;
  }
}

/** Đơn của người đang đăng nhập, mới nhất trước (do backend sắp xếp). */
export async function getMyOrders(): Promise<Order[]> {
  return (await apiFetch<ApiOrder[]>("/me/orders")).map(toOrder);
}
