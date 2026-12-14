import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { addToCart, clearCart, setQty } from "@/shared/cart/cart";
import { draftStore } from "@/shared/checkout/draft";
import { shopTime } from "@/shared/time/shopTime";
import { renderApp } from "@/test/renderApp";

let scrollTo: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
  sessionStorage.clear();
  clearCart();
  scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const delivery = { date: "2026-12-19", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" };
const rose = (qty: number) => addToCart({ productId: "hong-pastel-ban-mai", sizeId: "vua", qty });
const ecuador = (qty: number) => addToCart({ productId: "mau-don-hong-ecuador", sizeId: "vua", qty });
const day = (n: number) => screen.getByRole("button", { name: new RegExp(`\\b${n} tháng 12`, "i") });
const tooSoon = "Cần đặt trước ít nhất 24 giờ so với giờ nhận.";

test("arrow keys move between calendar days and Enter picks the focused one", async () => {
  rose(1);
  const { user } = renderApp("/dat-hang/giao-hang");
  await user.click(await screen.findByRole("button", { name: /Ngày nhận/ }));
  day(19).focus();
  await user.keyboard("{ArrowRight}");
  expect(day(20)).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(draftStore.get().delivery.date).toBe("2026-12-20");
});

test("a new page starts at the top", async () => {
  const { user, router } = renderApp("/");
  const link = await screen.findByRole("link", { name: /Bó Hồng Pastel Ban Mai/ });
  scrollTo.mockClear();
  await user.click(link);
  await waitFor(() => expect(router.state.location.pathname).toBe("/mau-hoa/hong-pastel-ban-mai"));
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
});

test("changing a catalog filter keeps the scroll position", async () => {
  const { user, router } = renderApp("/mau-hoa");
  const chip = await screen.findByRole("button", { name: "Cao cấp" });
  scrollTo.mockClear();
  await user.click(chip);
  await waitFor(() => expect(router.state.location.search).toContain("cao-cap"));
  expect(scrollTo).not.toHaveBeenCalled();
});

test("the mobile menu closes on any navigation", async () => {
  const { user } = renderApp("/mau-hoa");
  await user.click(await screen.findByRole("button", { name: "Mở menu điều hướng" }));
  await user.click(within(screen.getByRole("banner")).getByRole("link", { name: /Tiệm hoa đặt trước/ }));
  await waitFor(() => expect(screen.queryByRole("navigation", { name: "Menu di động" })).not.toBeInTheDocument());
});

test("picking another day clears the 24h error shown under the time", async () => {
  rose(1);
  draftStore.set({ delivery: { ...delivery, date: "2026-12-15" }, orderer: {} });
  const { user } = renderApp("/dat-hang/giao-hang");
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  expect(await screen.findByText(tooSoon)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Ngày nhận/ }));
  await user.click(day(19));
  await waitFor(() => expect(screen.queryByText(tooSoon)).not.toBeInTheDocument());
});

test("changing the time clears a date error from the schedule check", async () => {
  rose(1);
  draftStore.set({ delivery: { ...delivery, date: "2026-12-17" }, orderer: {} });
  const { user } = renderApp("/dat-hang/giao-hang");
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  expect(await screen.findByText(/đã nhận đủ đơn/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Giờ nhận/), { target: { value: "10:00" } });
  await waitFor(() => expect(screen.queryByText(/đã nhận đủ đơn/)).not.toBeInTheDocument());
});

test("the rejection reason is dropped once the schedule passes", async () => {
  rose(1);
  draftStore.set({ delivery, orderer: {}, rejection: tooSoon });
  const { user, router } = renderApp("/dat-hang/giao-hang");
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/thanh-toan"));
  expect(draftStore.get().rejection).toBeUndefined();
});

test("the rejection reason is dropped when the cart changes, the typed data stays", () => {
  rose(2);
  draftStore.set({ delivery, orderer: {}, rejection: "x" });
  setQty("hong-pastel-ban-mai", "vua", 1);
  expect(draftStore.get().rejection).toBeUndefined();
  expect(draftStore.get().delivery).toEqual(delivery);
});

test("the cart warns about a daily limit and delivery says how to fix it", async () => {
  ecuador(3);
  const cart = renderApp("/gio-hang");
  expect(await screen.findByText("Tiệm chỉ nhận tối đa 2 bó mẫu này trong một ngày.")).toBeInTheDocument();
  cart.unmount();

  draftStore.set({ delivery, orderer: {} });
  const { user } = renderApp("/dat-hang/giao-hang");
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  expect(await screen.findByText(/Vui lòng giảm số lượng trong giỏ hàng\./)).toBeInTheDocument();
});

test.each([
  [99, "Giỏ đã có tối đa 99 bó cho kích thước này."],
  [98, "Chỉ thêm được 1 bó, giỏ tối đa 99 bó cho mỗi kích thước."],
])("with %i already in the cart, adding says what really happened", async (inCart, message) => {
  rose(inCart);
  const { user } = renderApp("/mau-hoa/hong-pastel-ban-mai");
  await user.click(await screen.findByRole("button", { name: "Tăng số lượng" }));
  await user.click(screen.getByRole("button", { name: "Thêm vào giỏ hàng" }));
  expect(screen.getByRole("status")).toHaveTextContent(message);
  expect(screen.queryByText("Đã thêm vào giỏ hàng")).not.toBeInTheDocument();
});

test("a draft with a malformed date or time is ignored instead of crashing", async () => {
  rose(1);
  sessionStorage.setItem("flowershop.checkout", JSON.stringify({ delivery: { ...delivery, date: "abc", time: "99:99" }, orderer: {} }));
  expect(draftStore.get().delivery.date).toBeUndefined();
  expect(draftStore.get().delivery.time).toBeUndefined();
  const { router } = renderApp("/dat-hang/thanh-toan");
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/giao-hang"));
});
