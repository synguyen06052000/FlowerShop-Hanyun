import type { CartLine } from "@/shared/cart/cart";
import { orderTotals } from "./pricing";

const line = (price: number, qty = 1) => ({ lineTotal: price * qty, qty }) as CartLine;

test("deposit is 30% of flowers plus shipping", () => {
  expect(orderTotals([line(650_000), line(520_000), line(890_000)], 30_000)).toEqual({
    flowers: 2_060_000,
    shipping: 30_000,
    total: 2_090_000,
    deposit: 627_000,
    remaining: 1_463_000,
  });
});

test("deposit is rounded to whole dong", () => {
  expect(orderTotals([line(333_335)], 0).deposit).toBe(100_001);
});

test("deposit matches the server: integer rounding, half rounds up", () => {
  expect(orderTotals([line(25)], 0).deposit).toBe(8); // 7,5
  expect(orderTotals([line(15)], 0).deposit).toBe(5); // 4,5
  expect(orderTotals([line(14)], 0).deposit).toBe(4); // 4,2
});

test("empty cart costs nothing, not even shipping", () => {
  expect(orderTotals([], 30_000).total).toBe(0);
});
