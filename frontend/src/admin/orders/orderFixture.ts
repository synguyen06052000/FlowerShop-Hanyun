export const order = (over: Record<string, unknown> = {}) => ({
  id: 1,
  user_id: null,
  code: "HY990210AB2K",
  status: "cho_xac_nhan",
  placed_at: "2099-02-10T10:00:00+07:00",
  payment_deadline: "2099-02-10T12:00:00+07:00",
  delivery: { date: "2099-02-12", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "Chúc mừng!" },
  orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "Gọi trước khi giao" },
  lines: [{ product_name: "Bó Hồng Pastel", size_name: "Size Vừa", unit_price: 650000, qty: 2 }],
  totals: { items_total: 1300000, shipping_fee: 30000, total: 1330000, deposit_amount: 399000 },
  pay_mode: "deposit",
  pay_now: 399000,
  bank: { name: "NH", account_number: "1", account_holder: "T" },
  token: "secret-token",
  timeline: [],
  can_cancel: true,
  payment: { total: 1330000, paid: 0, refunded: 0, outstanding: 1330000, refund_due: 0, status: "chua_thanh_toan" },
  history: [{ old_status: null, new_status: "cho_xac_nhan", changed_at: "2099-02-10T10:00:00+07:00", actor: "khach", actor_id: null }],
  ...over,
});

export const SUMMARY = { total: 1330000, paid: 0, refunded: 0, outstanding: 1330000, refund_due: 0, status: "chua_thanh_toan" };

export const entry = (over: Record<string, unknown> = {}) => ({
  id: 1, kind: "thu", amount: 399000, method: "chuyen_khoan", recorded_at: "2099-02-10T10:30:00+07:00", actor_id: 1, note: "", ...over,
});

export const ledger = (summary: Record<string, unknown> = {}, entries: unknown[] = []) => ({
  summary: { ...SUMMARY, ...summary },
  entries,
});
