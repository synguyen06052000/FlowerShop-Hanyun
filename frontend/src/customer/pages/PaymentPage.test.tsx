import { screen, waitFor, within } from "@testing-library/react";
import { addToCart, clearCart } from "@/shared/cart/cart";
import { draftStore } from "@/shared/checkout/draft";
import { getOrder } from "@/shared/orders/api";
import { shopTime } from "@/shared/time/shopTime";
import { renderApp } from "@/test/renderApp";

const PATH = "/dat-hang/thanh-toan";
const delivery = {
  date: "2026-12-16",
  time: "09:00",
  name: "Minh Anh",
  phone: "0912345678",
  address: "42 Lý Tự Trọng",
  card: "Chúc mừng!",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
  sessionStorage.clear();
  clearCart();
  addToCart({ productId: "hong-pastel-ban-mai", sizeId: "vua", qty: 1 });
  draftStore.set({ delivery, orderer: {} });
});
afterEach(() => vi.useRealTimers());

const summary = () => screen.getByRole("region", { name: "Tóm tắt đơn" });
const submit = () => screen.findByRole("button", { name: "Đặt đơn" });

async function fillOrderer(user: ReturnType<typeof renderApp>["user"], email = "ha@example.com") {
  await user.type(await screen.findByLabelText(/Họ và tên người đặt/), "Thu Hà");
  await user.type(screen.getByLabelText(/Số điện thoại liên hệ/), "0908 112 233");
  await user.type(screen.getByLabelText(/Email/), email);
}

test("missing delivery details go back to step 2", async () => {
  draftStore.set({ delivery: { date: "2026-12-16" }, orderer: {} });
  const { router } = renderApp(PATH);
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/giao-hang"));
});

test("shows the delivery recap and switches the amount to transfer", async () => {
  const { user } = renderApp(PATH);
  expect(await screen.findByText("16/12/2026 • 09:00")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Sửa" })).toHaveAttribute("href", "/dat-hang/giao-hang");
  expect(screen.getByRole("radio", { name: /Đặt cọc trước 30%/ })).toBeChecked();
  const payNow = () => within(summary()).getByText("Cần chuyển khoản ngay").parentElement;
  expect(payNow()).toHaveTextContent("204.000đ");
  await user.click(screen.getByRole("radio", { name: /Thanh toán đủ 100%/ }));
  expect(payNow()).toHaveTextContent("680.000đ");
});

test("an invalid email blocks the order", async () => {
  const { user, router } = renderApp(PATH);
  await fillOrderer(user, "ha@");
  await user.click(await submit());
  expect(await screen.findByText("Vui lòng nhập email hợp lệ.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(PATH);
  expect(await getOrder("HY26121401")).toBeNull();
});

test("double click places exactly one order and clears cart and draft", async () => {
  const { user, router } = renderApp(PATH);
  await fillOrderer(user);
  await user.dblClick(await submit());
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/thanh-cong/HY26121401"));
  await waitFor(() => expect(draftStore.get().delivery).toEqual({}));
  expect(localStorage.getItem("flowershop.cart")).toBe("[]");
  expect(await getOrder("HY26121401")).not.toBeNull();
  expect(await getOrder("HY26121402")).toBeNull();
  expect(router.state.location.pathname).toBe("/dat-hang/thanh-cong/HY26121401");
});

test("too late at submit time returns to step 2 with the reason and the data", async () => {
  const { user, router } = renderApp(PATH);
  await fillOrderer(user);
  vi.setSystemTime(shopTime("2026-12-15 10:00").toDate());
  await user.click(await submit());
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/giao-hang"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Cần đặt trước ít nhất 24 giờ so với giờ nhận.");
  expect(screen.getByLabelText(/Tên người nhận/)).toHaveValue("Minh Anh");
  expect(draftStore.get().orderer.email).toBe("ha@example.com");
});
