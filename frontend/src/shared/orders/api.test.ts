import { draftStore } from "@/shared/checkout/draft";
import { shopTime } from "@/shared/time/shopTime";
import { createOrder, getOrder, OrderRejectedError, type OrderInput } from "./api";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const input = (over: Partial<OrderInput> = {}, date = "2026-12-16"): OrderInput => ({
  items: [
    { productId: "hong-pastel-ban-mai", sizeId: "vua", qty: 1 },
    { productId: "tulip-phan-ha-lan", sizeId: "nho", qty: 1 },
    { productId: "cam-tu-cau-suong-mai", sizeId: "lon", qty: 1 },
  ],
  delivery: { date, time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
  orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode: "deposit" },
  ...over,
});

test("creates a numbered order with deposit and a 2 working hour deadline", async () => {
  const first = await createOrder(input());
  expect(first.code).toBe("HY26121401");
  expect(first.payNow).toBe(627000);
  expect(first.totals.total).toBe(2090000);
  expect(shopTime(first.paymentDeadline).format("DD/MM HH:mm")).toBe("14/12 16:05");
  expect(first.lines[0]).toEqual({ name: "Bó Hồng Pastel Ban Mai", sizeName: "Size Vừa", qty: 1, price: 650000 });

  const second = await createOrder(input({ orderer: { ...input().orderer, payMode: "full" } }));
  expect(second.code).toBe("HY26121402");
  expect(second.payNow).toBe(2090000);
  expect(await getOrder("HY26121401")).toEqual(first);
  expect(await getOrder("HY00000000")).toBeNull();
});

test("rejects an empty cart or a day that is full, and stores nothing", async () => {
  await expect(createOrder(input({ items: [] }))).rejects.toThrow(OrderRejectedError);
  await expect(createOrder(input({}, "2026-12-17"))).rejects.toThrow("đã nhận đủ đơn");
  expect(await getOrder("HY26121401")).toBeNull();
});

test("still works when storage is blocked", async () => {
  const blocked = () => {
    throw new Error("SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  const order = await createOrder(input());
  expect(await getOrder(order.code)).toEqual(order);
  draftStore.set({ delivery: { name: "A" }, orderer: {} });
  expect(draftStore.get().delivery.name).toBe("A");
});
