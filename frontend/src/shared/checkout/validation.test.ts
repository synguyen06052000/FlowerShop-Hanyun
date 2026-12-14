import { resolveCart } from "@/shared/cart/cart";
import { PRODUCTS as products } from "@/test/mockCatalog";
import { shopTime } from "@/shared/time/shopTime";
import { checkSchedule, dateKey, deliverySchema, isDateSelectable, ordererSchema } from "./validation";

const hours = { open: "07:00", close: "21:00" };
const now = shopTime("2026-12-14 14:05");
const fullDates = ["2026-12-17"];

const ok = () => ({
  lines: resolveCart([{ productId: "hong-pastel-ban-mai", sizeId: "vua", qty: 1 }], products),
  hours,
  fullDates,
  now,
});

const timeRange = { field: "time", message: "Vui lòng chọn giờ nhận trong khung 07:00 – 21:00." };
const tooSoon = { field: "time", message: "Cần đặt trước ít nhất 24 giờ so với giờ nhận." };

test("checks delivery hours first, then the 24h lead time, then shop capacity", () => {
  expect(checkSchedule("2026-12-15", "14:05", ok())).toBeNull();
  expect(checkSchedule("2026-12-15", "14:04", ok())).toEqual(tooSoon);
  expect(checkSchedule("2026-12-16", "21:01", ok())).toEqual(timeRange);
  expect(checkSchedule("2026-12-14", "06:00", ok())).toEqual(timeRange);
  expect(checkSchedule("2026-12-17", "09:00", ok())).toEqual({
    field: "date",
    message: "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác.",
  });
});

test("adds up every size of one product against its daily limit", () => {
  const lines = resolveCart(
    [
      { productId: "mau-don-hong-ecuador", sizeId: "vua", qty: 2 },
      { productId: "mau-don-hong-ecuador", sizeId: "lon", qty: 1 },
    ],
    products,
  );
  expect(checkSchedule("2026-12-16", "09:00", { ...ok(), lines })).toEqual({
    field: "date",
    message: "Bó Mẫu Đơn & Hồng Ecuador chỉ nhận tối đa 2 bó trong một ngày. Vui lòng giảm số lượng trong giỏ hàng.",
  });
});

test("a day is selectable only while a delivery time on it is still 24h away", () => {
  expect(isDateSelectable("2026-12-15", hours, [], now)).toBe(true);
  expect(isDateSelectable("2026-12-14", hours, [], now)).toBe(false);
  expect(isDateSelectable("2026-12-17", hours, fullDates, now)).toBe(false);
});

test("dateKey keeps the calendar day whatever the machine timezone is", () => {
  expect(dateKey(new Date(2026, 11, 16))).toBe("2026-12-16");
  expect(dateKey(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
});

const delivery = {
  date: "2026-12-16",
  time: "09:00",
  name: "Minh Anh",
  phone: "0912 345 678",
  address: "42 Lý Tự Trọng",
  card: "",
};

test("delivery fields: phone has 10 digits, card message is at most 300 characters", () => {
  expect(deliverySchema.safeParse(delivery).success).toBe(true);
  expect(deliverySchema.safeParse({ ...delivery, phone: "12345" }).success).toBe(false);
  expect(deliverySchema.safeParse({ ...delivery, card: "a".repeat(300) }).success).toBe(true);
  expect(deliverySchema.safeParse({ ...delivery, card: "a".repeat(301) }).success).toBe(false);
  expect(deliverySchema.safeParse({ ...delivery, name: "   " }).success).toBe(false);
});

test("orderer needs a valid email; the note is optional", () => {
  const orderer = { name: "Lan", phone: "0903778990", email: "lan@example.com", note: "", payMode: "deposit" };
  expect(ordererSchema.safeParse(orderer).success).toBe(true);
  expect(ordererSchema.safeParse({ ...orderer, email: "lan@" }).success).toBe(false);
  expect(ordererSchema.safeParse({ ...orderer, payMode: "later" }).success).toBe(false);
});

test("the limit set for that day replaces the usual one", () => {
  const lines = resolveCart([{ productId: "mau-don-hong-ecuador", sizeId: "vua", qty: 3 }], products);
  const check = (limits: Record<string, number>) =>
    checkSchedule("2026-12-16", "09:00", { ...ok(), lines, limits });
  expect(check({ "mau-don-hong-ecuador": 10 })).toBeNull();
  expect(check({ "mau-don-hong-ecuador": 0 })).toEqual({
    field: "date",
    message: "Bó Mẫu Đơn & Hồng Ecuador không nhận đặt trong ngày này, vui lòng chọn ngày khác.",
  });
  expect(check({})?.message).toContain("tối đa 2 bó");
});
