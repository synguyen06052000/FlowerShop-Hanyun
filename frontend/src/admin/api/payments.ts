import { apiFetch } from "@/shared/api/client";

export const PAYMENT_LABEL: Record<string, string> = {
  chua_thanh_toan: "Chưa thanh toán",
  da_dat_coc: "Đã đặt cọc",
  da_thanh_toan_du: "Đã thanh toán đủ",
  hoan_mot_phan: "Đã hoàn tiền một phần",
  hoan_toan_bo: "Đã hoàn tiền toàn bộ",
};

export type PaymentSummary = {
  total: number;
  paid: number;
  refunded: number;
  outstanding: number;
  /** số tiền đơn đã hủy còn phải hoàn cho khách */
  refundDue: number;
  status: string;
};

export type PaymentKind = "thu" | "hoan";
export type PaymentMethod = "chuyen_khoan" | "tien_mat";

export type PaymentEntry = {
  id: number;
  kind: PaymentKind;
  amount: number;
  method: PaymentMethod;
  recordedAt: string;
  /** quản trị viên đã ghi; null nếu tài khoản đó đã bị xóa */
  actorId: number | null;
  note: string;
};

export type Ledger = { summary: PaymentSummary; entries: PaymentEntry[] };

export type ApiSummary = {
  total: number;
  paid: number;
  refunded: number;
  outstanding: number;
  refund_due: number;
  status: string;
};

type ApiLedger = {
  summary: ApiSummary;
  entries: { id: number; kind: PaymentKind; amount: number; method: PaymentMethod; recorded_at: string; actor_id: number | null; note: string }[];
};

export const toSummary = (s: ApiSummary): PaymentSummary => ({
  total: s.total,
  paid: s.paid,
  refunded: s.refunded,
  outstanding: s.outstanding,
  refundDue: s.refund_due,
  status: s.status,
});

const toLedger = (l: ApiLedger): Ledger => ({
  summary: toSummary(l.summary),
  entries: l.entries.map((e) => ({
    id: e.id,
    kind: e.kind,
    amount: e.amount,
    method: e.method,
    recordedAt: e.recorded_at,
    actorId: e.actor_id,
    note: e.note,
  })),
});

export async function getLedger(orderId: number): Promise<Ledger> {
  return toLedger(await apiFetch<ApiLedger>(`/admin/orders/${orderId}/payments`));
}

export type PaymentInput = {
  /** Một mã cho mỗi lần ghi; gửi lại cùng mã thì server không ghi dòng thứ hai. */
  requestId: string;
  kind: PaymentKind;
  amount: number;
  method: PaymentMethod;
  note: string;
};

export async function recordPayment(orderId: number, input: PaymentInput): Promise<Ledger> {
  const body = { request_id: input.requestId, kind: input.kind, amount: input.amount, method: input.method, note: input.note };
  return toLedger(await apiFetch<ApiLedger>(`/admin/orders/${orderId}/payments`, { method: "POST", body: JSON.stringify(body) }));
}
