import type { Product } from "@/shared/catalog/types";
import { paymentDeadline } from "@/shared/time/orderRules";
import { shopTime } from "@/shared/time/shopTime";
import { CATEGORIES, PRODUCTS } from "./mockCatalog";

type Options = {
  products?: Product[];
  /** giới hạn riêng của ngày được hỏi, ghi đè lên mặc định */
  limits?: Record<string, number>;
  /** đường dẫn chứa chuỗi này trả 500 */
  failing?: string;
  /** ngày đã đủ đơn; mặc định là ngày thứ 3 kể từ hôm nay */
  fullDates?: string[];
  /** POST /orders trả 409 với câu này */
  rejectOrder?: string;
  /** người đang đăng nhập; không có thì là khách */
  user?: FakeUser | null;
  /** POST …/cancel trả 409 với câu này (và đơn không hủy được nữa) */
  cancelRejects?: string;
};

export type FakeUser = { id: number; email: string; fullName: string; phone: string | null };

type FakeOrder = Record<string, unknown> & { request_id: string; token: string };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const toApi = ({ createdAt, soldCount, dailyLimit, ...product }: Product) => ({
  ...product,
  created_at: createdAt,
  sold_count: soldCount,
  daily_limit: dailyLimit,
});

/** Thay fetch bằng một API giả cùng dạng với backend (sản phẩm, cấu hình tiệm, đơn hàng). */
export function installFakeApi({ products = PRODUCTS, limits = {}, failing, fullDates, rejectOrder, user = null, cancelRejects }: Options = {}) {
  const auth: { user: FakeUser | null } = { user };
  const orders: FakeOrder[] = [];
  const requests: unknown[] = [];
  const cancels: string[] = [];
  const favoriteMerges: string[][] = [];
  const resets: unknown[] = [];

  function placeOrder(body: Record<string, any>) {
    const existing = orders.find((order) => order.request_id === body.request_id);
    if (existing) return json(existing, 200);
    const lines = body.items.map((item: { product_id: number; size: string; qty: number }) => {
      const product = products.find((p) => p.id === String(item.product_id))!;
      const size = product.sizes.find((s) => s.id === item.size)!;
      return { product_name: product.name, size_name: size.name, unit_price: size.price, qty: item.qty };
    });
    const items = lines.reduce((sum: number, l: { unit_price: number; qty: number }) => sum + l.unit_price * l.qty, 0);
    const total = items + 30000;
    const deposit = Math.floor((total * 3 + 5) / 10);
    const now = shopTime();
    const n = orders.length + 1;
    const order: FakeOrder = {
      request_id: body.request_id,
      code: `HY${now.format("YYMMDD")}AB${n}K`,
      token: `token-${n}`,
      status: "cho_xac_nhan",
      placed_at: now.format(),
      payment_deadline: paymentDeadline(now, { open: "07:00", close: "21:00" }).format(),
      delivery: body.delivery,
      orderer: body.orderer,
      lines,
      totals: { items_total: items, shipping_fee: 30000, total, deposit_amount: deposit },
      pay_mode: body.pay_mode,
      pay_now: body.pay_mode === "full" ? total : deposit,
      bank: { name: "Ngân hàng thử", account_number: "0123 4567 89", account_holder: "TIEM HOA THU" },
      can_cancel: true,
      payment: { total, paid: 0, refunded: 0, outstanding: total, refund_due: 0, status: "chua_thanh_toan" },
      timeline: [{ status: "cho_xac_nhan", at: now.format() }],
    };
    orders.push(order);
    return json(order, 201);
  }

  const apiUser = (u: FakeUser) => ({ id: u.id, email: u.email, full_name: u.fullName, phone: u.phone, is_admin: false });

  function authApi(path: string, init?: RequestInit) {
    if (path === "/auth/me" && !init?.method) {
      return auth.user ? json(apiUser(auth.user)) : json({ detail: "Chưa đăng nhập" }, 401);
    }
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (path === "/auth/me" && init?.method === "PATCH") {
      if (!auth.user) return json({ detail: "Chưa đăng nhập" }, 401);
      requests.push(body);
      auth.user = { ...auth.user, fullName: body.full_name ?? auth.user.fullName, phone: body.phone ?? auth.user.phone };
      return json(apiUser(auth.user));
    }
    if (path === "/auth/me/password") {
      requests.push(body);
      return body.current_password === "matkhau123" ? new Response(null, { status: 204 }) : json({ detail: "Mật khẩu hiện tại không đúng" }, 400);
    }
    if (path === "/auth/login") {
      if (body.email === "ha@example.com" && body.password === "matkhau123") {
        auth.user = { id: 1, email: "ha@example.com", fullName: "Thu Hà", phone: "0908112233" };
        return json(apiUser(auth.user));
      }
      return json({ detail: "Email hoặc mật khẩu không đúng" }, 401);
    }
    if (path === "/auth/register") {
      if (body.email === "ha@example.com") return json({ detail: "Email đã được đăng ký" }, 409);
      auth.user = { id: 2, email: body.email, fullName: body.full_name, phone: body.phone };
      requests.push(body);
      return json(apiUser(auth.user), 201);
    }
    if (path === "/auth/password-reset/request") {
      resets.push(body);
      return new Response(null, { status: 204 });
    }
    if (path === "/auth/password-reset/confirm") {
      resets.push(body);
      return body.token === "good" ? new Response(null, { status: 204 }) : json({ detail: "Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn" }, 400);
    }
    if (path === "/auth/logout") {
      auth.user = null;
      return new Response(null, { status: 204 });
    }
    return json({ detail: "Không có route giả" }, 404);
  }

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input)).pathname;
    if (failing && path.includes(failing)) return json({ detail: "lỗi giả" }, 500);
    if (path.startsWith("/auth/")) return authApi(path, init);
    if (path === "/me/orders") {
      return auth.user ? json([...orders].reverse()) : json({ detail: "Chưa đăng nhập" }, 401);
    }
    if (path === "/favorites/merge" && init?.method === "POST") {
      const ids = JSON.parse(String(init.body)).product_ids as string[];
      favoriteMerges.push(ids);
      return json({ product_ids: ids });
    }
    if (path === "/orders" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      requests.push(body);
      return rejectOrder ? json({ detail: rejectOrder }, 409) : placeOrder(body);
    }
    if (path === "/orders/lookup" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      requests.push(body);
      const found = orders.find((order) => {
        const orderer = order.orderer as { phone: string; email: string };
        const contact = String(body.contact).replace(/\s/g, "");
        return order.code === body.code && (contact === orderer.phone || contact === orderer.email);
      });
      return found ? json(found) : json({ detail: "Không tìm thấy đơn hàng" }, 404);
    }
    const cancel = /^\/orders\/by-token\/(.+)\/cancel$/.exec(path);
    if (cancel && init?.method === "POST") {
      const token = decodeURIComponent(cancel[1]);
      cancels.push(token);
      const order = orders.find((o) => o.token === token);
      if (!order) return json({ detail: "Không tìm thấy đơn hàng" }, 404);
      order.can_cancel = false;
      if (cancelRejects) return json({ detail: cancelRejects }, 409);
      order.status = "da_huy";
      (order.timeline as unknown[]).push({ status: "da_huy", at: shopTime().format() });
      return json(order);
    }
    const byToken = /^\/orders\/by-token\/(.+)$/.exec(path);
    if (byToken) {
      const found = orders.find((order) => order.token === decodeURIComponent(byToken[1]));
      return found ? json(found) : json({ detail: "Không tìm thấy đơn hàng" }, 404);
    }
    if (path === "/shop/config") {
      return json({
        delivery_open: "07:00",
        delivery_close: "21:00",
        working_open: "07:00",
        working_close: "21:00",
        shipping_fee: 30000,
        bank: { name: "Ngân hàng thử", account_number: "0123 4567 89", account_holder: "TIEM HOA THU" },
      });
    }
    if (path === "/shop/full-dates") {
      return json({ dates: fullDates ?? [shopTime().add(3, "day").format("YYYY-MM-DD")] });
    }
    if (path === "/catalog/categories") return json(CATEGORIES);
    if (path === "/catalog/products") return json(products.map(toApi));

    const day = /^\/catalog\/days\/([\d-]+)\/limits$/.exec(path);
    if (day) {
      const defaults = Object.fromEntries(products.map((p) => [p.id, p.dailyLimit]));
      return json({ date: day[1], limits: { ...defaults, ...limits } });
    }

    const slug = /^\/catalog\/products\/(.+)$/.exec(path);
    const found = slug && products.find((p) => p.slug === decodeURIComponent(slug[1]));
    return found ? json(toApi(found)) : json({ detail: "Không tìm thấy" }, 404);
  });
  return { orders, requests, auth, cancels, favoriteMerges, resets };
}
