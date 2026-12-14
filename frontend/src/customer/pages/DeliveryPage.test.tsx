import { fireEvent, screen, waitFor } from "@testing-library/react";
import { addToCart, clearCart } from "@/shared/cart/cart";
import { draftStore } from "@/shared/checkout/draft";
import { shopTime } from "@/shared/time/shopTime";
import { renderApp } from "@/test/renderApp";

const PATH = "/dat-hang/giao-hang";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
  sessionStorage.clear();
  clearCart();
});
afterEach(() => vi.useRealTimers());

const fillCart = () => addToCart({ productId: "hong-pastel-ban-mai", sizeId: "vua", qty: 1 });
const dateButton = () => screen.findByRole("button", { name: /Ngày nhận/ });
const day = (n: number) => screen.getByRole("button", { name: new RegExp(`\\b${n} tháng 12`, "i") });

test("an empty cart goes back to step 1", async () => {
  const { router } = renderApp(PATH);
  await waitFor(() => expect(router.state.location.pathname).toBe("/gio-hang"));
});

test("continue with an empty form explains every required field", async () => {
  fillCart();
  const { user, router } = renderApp(PATH);
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  for (const message of [
    "Vui lòng chọn ngày nhận.",
    "Vui lòng chọn giờ nhận.",
    "Vui lòng nhập tên người nhận.",
    "Vui lòng nhập số điện thoại.",
    "Vui lòng nhập địa chỉ giao hoa.",
  ]) {
    expect(await screen.findByText(message)).toBeInTheDocument();
  }
  expect(router.state.location.pathname).toBe(PATH);
});

test("the calendar stores the clicked day and blocks full or too early days", async () => {
  fillCart();
  const { user } = renderApp(PATH);
  await user.click(await dateButton());
  expect(day(14)).toBeDisabled();
  expect(day(17)).toBeDisabled();
  await user.click(day(16));
  expect(await dateButton()).toHaveTextContent("16/12/2026");
  expect(draftStore.get().delivery.date).toBe("2026-12-16");
});

test("a complete form goes to payment and is still there on the way back", async () => {
  fillCart();
  const first = renderApp(PATH);
  const { user } = first;
  await user.click(await dateButton());
  await user.click(day(16));
  fireEvent.change(screen.getByLabelText(/Giờ nhận/), { target: { value: "09:00" } });
  await user.type(screen.getByLabelText(/Tên người nhận/), "Minh Anh");
  await user.type(screen.getByLabelText(/Số điện thoại người nhận/), "0912 345 678");
  await user.type(screen.getByLabelText(/Địa chỉ giao hoa/), "42 Lý Tự Trọng");
  await user.type(screen.getByLabelText(/Lời nhắn trên thiệp/), "Chúc mừng!");
  await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
  await waitFor(() => expect(first.router.state.location.pathname).toBe("/dat-hang/thanh-toan"));

  first.unmount();
  renderApp(PATH);
  expect(await dateButton()).toHaveTextContent("16/12/2026");
  expect(screen.getByLabelText(/Tên người nhận/)).toHaveValue("Minh Anh");
  expect(screen.getByLabelText(/Lời nhắn trên thiệp/)).toHaveValue("Chúc mừng!");
});

test("a time less than 24h away stays on the step with the reason", async () => {
  fillCart();
  draftStore.set({
    delivery: { date: "2026-12-15", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
    orderer: {},
  });
  const { user, router } = renderApp(PATH);
  await user.click(await screen.findByRole("button", { name: "Tiếp tục" }));
  expect(await screen.findByText("Cần đặt trước ít nhất 24 giờ so với giờ nhận.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(PATH);
});

test("shows why the order was sent back until the customer edits", async () => {
  fillCart();
  draftStore.set({ delivery: {}, orderer: {}, rejection: "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác." });
  const { user } = renderApp(PATH);
  expect(await screen.findByRole("alert")).toHaveTextContent("đã nhận đủ đơn");
  await user.type(screen.getByLabelText(/Tên người nhận/), "A");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
