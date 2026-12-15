import { ApiError } from "@/shared/api/client";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { getFullDates, getShopConfig } from "./api";

afterEach(() => vi.useRealTimers());

test("reads the shop config in the shape the screens use", async () => {
  installFakeApi();
  expect(await getShopConfig()).toEqual({
    deliveryHours: { open: "07:00", close: "21:00" },
    workingHours: { open: "07:00", close: "21:00" },
    shippingFee: 30_000,
    bank: { name: "Ngân hàng thử", accountNumber: "0123 4567 89", accountHolder: "TIEM HOA THU" },
  });
});

test("asks for a year of full days starting today (Vietnam time)", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 23:30").toDate());
  const fetch = vi.fn(async () => new Response(JSON.stringify({ dates: ["2026-12-17"] })));
  vi.stubGlobal("fetch", fetch);
  expect(await getFullDates()).toEqual(["2026-12-17"]);
  const url = new URL(String((fetch.mock.calls[0] as unknown[])[0]));
  expect(url.pathname).toBe("/shop/full-dates");
  expect(url.searchParams.get("from")).toBe("2026-12-14");
  expect(url.searchParams.get("to")).toBe("2027-12-14");
});

test("an API error is not hidden", async () => {
  installFakeApi({ failing: "/shop/config" });
  await expect(getShopConfig()).rejects.toBeInstanceOf(ApiError);
});
