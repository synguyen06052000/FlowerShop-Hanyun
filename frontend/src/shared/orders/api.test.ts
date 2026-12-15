import type { CartLine } from "@/shared/cart/cart";
import { ApiError } from "@/shared/api/client";
import { PRODUCTS } from "@/test/mockCatalog";
import { installFakeApi } from "@/test/fakeApi";
import { createOrder, getOrderByToken, newRequestId, OrderRejectedError, type OrderInput } from "./api";

const line = (productId: string, sizeId: "nho" | "vua" | "lon", qty = 1): CartLine => {
  const product = PRODUCTS.find((p) => p.id === productId)!;
  const size = product.sizes.find((s) => s.id === sizeId)!;
  return { product, size, qty, lineTotal: size.price * qty };
};

const input = (over: Partial<OrderInput> = {}): OrderInput => ({
  requestId: "11111111-1111-4111-8111-111111111111",
  lines: [line("1", "vua")],
  delivery: { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
  orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode: "deposit" },
  expectedTotal: 680_000,
  ...over,
});

test("sends the order the way the server expects and maps the answer", async () => {
  const api = installFakeApi();
  const order = await createOrder(input());
  expect(api.requests).toEqual([
    {
      request_id: "11111111-1111-4111-8111-111111111111",
      items: [{ product_id: 1, size: "vua", qty: 1 }],
      delivery: { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
      orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "" },
      pay_mode: "deposit",
      expected_total: 680_000,
    },
  ]);
  expect(order).toMatchObject({
    payMode: "deposit",
    payNow: 204_000,
    totals: { flowers: 650_000, shipping: 30_000, total: 680_000, deposit: 204_000, remaining: 476_000 },
    lines: [{ name: "Bó Hồng Pastel Ban Mai", sizeName: "Size Vừa", qty: 1, price: 650_000 }],
    orderer: { name: "Thu Hà", email: "ha@example.com" },
    bank: { name: "Ngân hàng thử", accountNumber: "0123 4567 89", accountHolder: "TIEM HOA THU" },
  });
  expect(await getOrderByToken(order.token)).toEqual(order);
});

test("paying in full asks for the whole amount", async () => {
  installFakeApi();
  const order = await createOrder(input({ orderer: { ...input().orderer, payMode: "full" } }));
  expect(order.payNow).toBe(680_000);
});

test("sending the same request twice gives the same order", async () => {
  const api = installFakeApi();
  const first = await createOrder(input());
  const again = await createOrder(input());
  expect(again.code).toBe(first.code);
  expect(api.orders).toHaveLength(1);
});

test("a refusal from the server becomes a rejection with its own words", async () => {
  installFakeApi({ rejectOrder: "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác." });
  await expect(createOrder(input())).rejects.toThrow(OrderRejectedError);
  await expect(createOrder(input())).rejects.toThrow("Ngày này tiệm đã nhận đủ đơn");
});

test("other failures stay API errors so the caller can retry", async () => {
  installFakeApi({ failing: "/orders" });
  await expect(createOrder(input())).rejects.toBeInstanceOf(ApiError);
});

test("an unknown token is null, a server failure is an error", async () => {
  installFakeApi();
  expect(await getOrderByToken("khong-co")).toBeNull();
  installFakeApi({ failing: "/orders/by-token" });
  await expect(getOrderByToken("x")).rejects.toBeInstanceOf(ApiError);
});

test("request ids are UUIDs even without crypto.randomUUID", () => {
  const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  expect(newRequestId()).toMatch(pattern);
  vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array) => a.fill(7) });
  expect(newRequestId()).toMatch(pattern);
  vi.unstubAllGlobals();
});
