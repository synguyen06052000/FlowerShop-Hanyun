import { apiFetch } from "@/shared/api/client";
import { toSummary, type ApiSummary, type PaymentSummary } from "./payments";

export const STATUS_LABEL: Record<string, string> = {
  cho_xac_nhan: "Chờ xác nhận",
  da_xac_nhan: "Đã xác nhận",
  dang_chuan_bi: "Đang chuẩn bị",
  dang_giao: "Đang giao",
  hoan_thanh: "Hoàn thành",
  da_huy: "Đã hủy",
};

export type AdminOrder = {
  id: number;
  userId: number | null;
  code: string;
  status: string;
  placedAt: string;
  paymentDeadline: string;
  delivery: { date: string; time: string; name: string; phone: string; address: string; card: string };
  orderer: { name: string; phone: string; email: string; note: string };
  lines: { name: string; sizeName: string; unitPrice: number; qty: number }[];
  totals: { itemsTotal: number; shippingFee: number; total: number; depositAmount: number };
  payMode: "deposit" | "full";
  payNow: number;
  payment: PaymentSummary;
  history: { oldStatus: string | null; newStatus: string; changedAt: string; actor: string }[];
};

type ApiOrder = {
  id: number;
  user_id: number | null;
  code: string;
  status: string;
  placed_at: string;
  payment_deadline: string;
  delivery: AdminOrder["delivery"];
  orderer: AdminOrder["orderer"];
  lines: { product_name: string; size_name: string; unit_price: number; qty: number }[];
  totals: { items_total: number; shipping_fee: number; total: number; deposit_amount: number };
  pay_mode: "deposit" | "full";
  pay_now: number;
  payment: ApiSummary;
  history: { old_status: string | null; new_status: string; changed_at: string; actor: string }[];
};

const toOrder = (o: ApiOrder): AdminOrder => ({
  id: o.id,
  userId: o.user_id,
  code: o.code,
  status: o.status,
  placedAt: o.placed_at,
  paymentDeadline: o.payment_deadline,
  delivery: o.delivery,
  orderer: o.orderer,
  lines: o.lines.map((l) => ({ name: l.product_name, sizeName: l.size_name, unitPrice: l.unit_price, qty: l.qty })),
  totals: {
    itemsTotal: o.totals.items_total,
    shippingFee: o.totals.shipping_fee,
    total: o.totals.total,
    depositAmount: o.totals.deposit_amount,
  },
  payMode: o.pay_mode,
  payNow: o.pay_now,
  payment: toSummary(o.payment),
  history: o.history.map((h) => ({ oldStatus: h.old_status, newStatus: h.new_status, changedAt: h.changed_at, actor: h.actor })),
});

export type OrderFilter = { date: string; status: string; q?: string; paymentStatus?: string };

export async function listOrders(filter: OrderFilter, limit: number, offset: number): Promise<AdminOrder[]> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (filter.date) params.set("date", filter.date);
  if (filter.status) params.set("status", filter.status);
  if (filter.q?.trim()) params.set("q", filter.q.trim());
  if (filter.paymentStatus) params.set("payment_status", filter.paymentStatus);
  return (await apiFetch<ApiOrder[]>(`/admin/orders?${params}`)).map(toOrder);
}

export async function getOrder(id: number): Promise<AdminOrder> {
  return toOrder(await apiFetch<ApiOrder>(`/admin/orders/${id}`));
}

export async function setStatus(id: number, status: string): Promise<AdminOrder> {
  return toOrder(await apiFetch<ApiOrder>(`/admin/orders/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }));
}

export async function setShippingFee(id: number, shippingFee: number): Promise<AdminOrder> {
  return toOrder(
    await apiFetch<ApiOrder>(`/admin/orders/${id}/shipping-fee`, {
      method: "PUT",
      body: JSON.stringify({ shipping_fee: shippingFee }),
    }),
  );
}

/** Mọi đơn giao trong khoảng ngày (gồm cả hai đầu), tải hết theo trang 200. */
export async function listDeliveries(from: string, to: string): Promise<AdminOrder[]> {
  const all: AdminOrder[] = [];
  for (let offset = 0; ; offset += 200) {
    const params = new URLSearchParams({ delivery_from: from, delivery_to: to, limit: "200", offset: String(offset) });
    const page = await apiFetch<ApiOrder[]>(`/admin/orders?${params}`);
    all.push(...page.map(toOrder));
    if (page.length < 200) return all;
  }
}

export async function listCustomerOrders(email: string): Promise<AdminOrder[]> {
  const params = new URLSearchParams({ orderer_email: email, limit: "200" });
  return (await apiFetch<ApiOrder[]>(`/admin/orders?${params}`)).map(toOrder);
}
