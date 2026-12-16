export const dashboard = (over: Record<string, unknown> = {}) => ({
  as_of: "2099-02-10T15:00:00+07:00",
  delivery_today: { total: 18, done: 12 },
  open_by_status: { cho_xac_nhan: 5, da_xac_nhan: 9, dang_chuan_bi: 7, dang_giao: 4 },
  last_7_days: { hoan_thanh: 64, da_huy: 3 },
  revenue: { today: 1360000, yesterday: 680000, month: 186400000 },
  cashflow_month: { paid: 142300000, refunded: 5200000, refund_count: 4 },
  receivable: { outstanding: 38900000, refund_due: 203000 },
  revenue_7_days: [{ date: "2099-02-09", revenue: 680000 }, { date: "2099-02-10", revenue: 1360000 }],
  expiring: [
    { id: 1, code: "HY990210AB2K", orderer_name: "Phạm Thảo", amount_due: 399000, payment_deadline: "2099-02-10T15:18:00+07:00", seconds_left: 1080 },
    { id: 2, code: "HY0002", orderer_name: "Lê Bảo", amount_due: 500000, payment_deadline: "2099-02-10T16:15:00+07:00", seconds_left: 4500 },
    { id: 3, code: "HY0003", orderer_name: "Ngọc Mai", amount_due: 480000, payment_deadline: "2099-02-10T14:00:00+07:00", seconds_left: 0 },
  ],
  top_products_month: [{ product_id: 6, name: "Bó Hồng Pastel", qty: 62, revenue: 40300000, share: 0.33 }],
  ...over,
});

export const EMPTY_DASHBOARD = dashboard({
  delivery_today: { total: 0, done: 0 },
  open_by_status: { cho_xac_nhan: 0, da_xac_nhan: 0, dang_chuan_bi: 0, dang_giao: 0 },
  last_7_days: { hoan_thanh: 0, da_huy: 0 },
  revenue: { today: 0, yesterday: 0, month: 0 },
  cashflow_month: { paid: 0, refunded: 0, refund_count: 0 },
  receivable: { outstanding: 0, refund_due: 0 },
  revenue_7_days: [{ date: "2099-02-10", revenue: 0 }],
  expiring: [],
  top_products_month: [],
});

export const summary = (over: Record<string, unknown> = {}) => ({
  granularity: "day",
  from: "2099-02-09",
  to: "2099-02-10",
  rows: [
    { period: "2099-02-09", orders_done: 1, revenue: 680000, paid: 204000, refunded: 0 },
    { period: "2099-02-10", orders_done: 2, revenue: 1360000, paid: 950000, refunded: 100000 },
  ],
  totals: { orders_done: 3, revenue: 2040000, paid: 1154000, refunded: 100000, net_cashflow: 1054000 },
  receivable: { outstanding: 2346000, refund_due: 0 },
  ...over,
});

export const topProducts = {
  from: "2099-02-09",
  to: "2099-02-10",
  total_qty: 4,
  items: [{ product_id: 6, name: "Bó Hồng Pastel", qty: 3, share: 0.75, revenue: 2220000 }],
};
