import { apiFetch } from "@/shared/api/client";

export type TopProduct = { productId: number; name: string; qty: number; revenue: number; share?: number };
export type Receivable = { outstanding: number; refundDue: number };

export type Dashboard = {
  asOf: string;
  deliveryToday: { total: number; done: number };
  openByStatus: Record<string, number>;
  last7Days: { done: number; cancelled: number };
  revenue: { today: number; yesterday: number; month: number };
  cashflowMonth: { paid: number; refunded: number; refundCount: number };
  receivable: Receivable;
  revenue7Days: { date: string; revenue: number }[];
  expiring: { id: number; code: string; ordererName: string; amountDue: number; secondsLeft: number }[];
  topProducts: TopProduct[];
};

export type Granularity = "day" | "month" | "year";
export type SummaryRow = { period: string; ordersDone: number; revenue: number; paid: number; refunded: number };
export type Summary = {
  from: string;
  to: string;
  rows: SummaryRow[];
  totals: { ordersDone: number; revenue: number; paid: number; refunded: number; netCashflow: number };
  receivable: Receivable;
};
export type TopProducts = { totalQty: number; items: TopProduct[] };

type ApiProduct = { product_id: number; name: string; qty: number; revenue: number; share?: number };
type ApiReceivable = { outstanding: number; refund_due: number };
type ApiDashboard = {
  as_of: string;
  delivery_today: Dashboard["deliveryToday"];
  open_by_status: Record<string, number>;
  last_7_days: { hoan_thanh: number; da_huy: number };
  revenue: Dashboard["revenue"];
  cashflow_month: { paid: number; refunded: number; refund_count: number };
  receivable: ApiReceivable;
  revenue_7_days: Dashboard["revenue7Days"];
  expiring: { id: number; code: string; orderer_name: string; amount_due: number; seconds_left: number }[];
  top_products_month: ApiProduct[];
};
type ApiRow = { period: string; orders_done: number; revenue: number; paid: number; refunded: number };
type ApiSummary = {
  from: string;
  to: string;
  rows: ApiRow[];
  totals: { orders_done: number; revenue: number; paid: number; refunded: number; net_cashflow: number };
  receivable: ApiReceivable;
};

const toProduct = (p: ApiProduct): TopProduct => ({ productId: p.product_id, name: p.name, qty: p.qty, revenue: p.revenue, share: p.share });
const toReceivable = (r: ApiReceivable): Receivable => ({ outstanding: r.outstanding, refundDue: r.refund_due });

export async function getDashboard(): Promise<Dashboard> {
  const d = await apiFetch<ApiDashboard>("/admin/dashboard");
  return {
    asOf: d.as_of,
    deliveryToday: d.delivery_today,
    openByStatus: d.open_by_status,
    last7Days: { done: d.last_7_days.hoan_thanh, cancelled: d.last_7_days.da_huy },
    revenue: d.revenue,
    cashflowMonth: { paid: d.cashflow_month.paid, refunded: d.cashflow_month.refunded, refundCount: d.cashflow_month.refund_count },
    receivable: toReceivable(d.receivable),
    revenue7Days: d.revenue_7_days,
    expiring: d.expiring.map((e) => ({
      id: e.id, code: e.code, ordererName: e.orderer_name, amountDue: e.amount_due, secondsLeft: e.seconds_left,
    })),
    topProducts: d.top_products_month.map(toProduct),
  };
}

function range(from: string, to: string): URLSearchParams {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return params;
}

export async function getSummary({ granularity, from, to }: { granularity: Granularity; from: string; to: string }): Promise<Summary> {
  const params = range(from, to);
  params.set("granularity", granularity);
  const s = await apiFetch<ApiSummary>(`/admin/reports/summary?${params}`);
  return {
    from: s.from,
    to: s.to,
    rows: s.rows.map((r) => ({ period: r.period, ordersDone: r.orders_done, revenue: r.revenue, paid: r.paid, refunded: r.refunded })),
    totals: {
      ordersDone: s.totals.orders_done, revenue: s.totals.revenue, paid: s.totals.paid,
      refunded: s.totals.refunded, netCashflow: s.totals.net_cashflow,
    },
    receivable: toReceivable(s.receivable),
  };
}

export async function getTopProducts({ from, to }: { from: string; to: string }): Promise<TopProducts> {
  const t = await apiFetch<{ total_qty: number; items: ApiProduct[] }>(`/admin/reports/top-products?${range(from, to)}`);
  return { totalQty: t.total_qty, items: t.items.map(toProduct) };
}
