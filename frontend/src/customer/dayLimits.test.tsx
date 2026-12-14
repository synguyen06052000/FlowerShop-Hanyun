import { screen, waitFor } from "@testing-library/react";
import { addToCart, clearCart } from "@/shared/cart/cart";
import { draftStore } from "@/shared/checkout/draft";
import { createOrder } from "@/shared/orders/api";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

const DELIVERY = "/dat-hang/giao-hang";
const PEONY = "mau-don-hong-ecuador"; // ngày thường nhận 2 bó
const HONG = "hong-pastel-ban-mai";
const delivery = { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" };
const orderer = { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode: "deposit" as const };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
  sessionStorage.clear();
  clearCart();
  draftStore.set({ delivery, orderer: {} });
});
afterEach(() => vi.useRealTimers());

async function pressContinue() {
  const view = renderApp(DELIVERY);
  await view.user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  return view;
}

test("a tighter limit on that day stops the delivery step and the order", async () => {
  installFakeApi({ limits: { [HONG]: 1 } });
  addToCart({ productId: HONG, sizeId: "vua", qty: 2 });
  const { router } = await pressContinue();
  expect(await screen.findByText(/chỉ nhận tối đa 1 bó trong một ngày/)).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(DELIVERY);
  const items = [{ productId: HONG, sizeId: "vua" as const, qty: 2 }];
  await expect(createOrder({ items, delivery, orderer })).rejects.toThrow("tối đa 1 bó");
});

test("a looser limit lets the customer through and the payment step keeps them", async () => {
  installFakeApi({ limits: { [PEONY]: 10 } });
  addToCart({ productId: PEONY, sizeId: "vua", qty: 3 });
  const { router } = await pressContinue();
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/thanh-toan"));
  expect(await screen.findByRole("button", { name: "Đặt đơn" })).toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(router.state.location.pathname).toBe("/dat-hang/thanh-toan");
});

test("opening payment with a day that no longer fits goes back with the reason", async () => {
  installFakeApi({ limits: { [HONG]: 0 } });
  addToCart({ productId: HONG, sizeId: "vua", qty: 1 });
  const { router } = renderApp("/dat-hang/thanh-toan");
  await waitFor(() => expect(router.state.location.pathname).toBe(DELIVERY));
  expect(await screen.findByRole("alert")).toHaveTextContent("không nhận đặt trong ngày này");
});

test("when the limits cannot be read the customer stays with a message", async () => {
  installFakeApi({ failing: "/catalog/days" });
  addToCart({ productId: HONG, sizeId: "vua", qty: 1 });
  const { router } = await pressContinue();
  expect(await screen.findByText("Không kiểm tra được giới hạn ngày này, vui lòng thử lại.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(DELIVERY);
});
