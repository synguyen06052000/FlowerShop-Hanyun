import type { Dayjs } from "dayjs";
import { hasAtLeast24hBefore, isWithinHours, paymentDeadline } from "./orderRules";
import { SHOP_TZ, shopTime } from "./shopTime";

const H = { open: "07:00", close: "21:00" };
const t = (s: string) => shopTime(s); // giờ Việt Nam
const fmt = (d: Dayjs) => d.tz(SHOP_TZ).format("YYYY-MM-DD HH:mm");

test("naive string is Vietnam time", () => {
  expect(shopTime("2026-02-10 09:00").utc().format("YYYY-MM-DD HH:mm")).toBe("2026-02-10 02:00");
});

test("string with offset and Date are converted to Vietnam time", () => {
  expect(fmt(shopTime("2026-02-10T02:00:00Z"))).toBe("2026-02-10 09:00");
  expect(fmt(shopTime(new Date("2026-02-10T02:00:00Z")))).toBe("2026-02-10 09:00");
  expect(shopTime("2026-02-10T02:00:00Z").format("HH:mm")).toBe("09:00");
});

test("24h boundary inclusive", () => {
  expect(hasAtLeast24hBefore(t("2026-02-11 10:00"), t("2026-02-10 10:00"))).toBe(true);
  expect(hasAtLeast24hBefore(t("2026-02-11 09:59"), t("2026-02-10 10:00"))).toBe(false);
});

test("delivery window inclusive", () => {
  expect(isWithinHours(t("2026-02-10 07:00"), H)).toBe(true);
  expect(isWithinHours(t("2026-02-10 21:00"), H)).toBe(true);
  expect(isWithinHours(t("2026-02-10 21:01"), H)).toBe(false);
  expect(isWithinHours(t("2026-02-10 06:59"), H)).toBe(false);
});

test.each([
  ["2026-02-09 23:00", "2026-02-10 09:00"], // ví dụ trong spec
  ["2026-02-10 10:00", "2026-02-10 12:00"],
  ["2026-02-10 20:30", "2026-02-11 08:30"], // Review Focus #2
  ["2026-02-10 05:00", "2026-02-10 09:00"],
  ["2026-02-10 21:00", "2026-02-11 09:00"],
  ["2026-02-10 19:00", "2026-02-10 21:00"],
])("payment deadline %s -> %s", (placed, expected) => {
  expect(fmt(paymentDeadline(t(placed), H))).toBe(expected);
});

// Máy khách ở Mỹ đổi giờ mùa hè ngày 2026-03-08: kết quả vẫn phải theo giờ Việt Nam.
test.each([
  ["2026-03-07 20:00", "2026-03-08 08:00"],
  ["2026-03-08 14:00", "2026-03-08 16:00"],
])("payment deadline across the customer's DST change %s -> %s", (placed, expected) => {
  expect(fmt(paymentDeadline(t(placed), H))).toBe(expected);
});

test("working hours that never open are rejected instead of looping forever", () => {
  expect(() => paymentDeadline(t("2026-02-10 10:00"), { open: "21:00", close: "07:00" })).toThrow();
});
