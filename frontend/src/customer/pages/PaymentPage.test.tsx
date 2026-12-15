import { screen, waitFor, within } from "@testing-library/react";
import { addToCart, clearCart } from "@/shared/cart/cart";
import { draftStore } from "@/shared/checkout/draft";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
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
  addToCart({ productId: "1", sizeId: "vua", qty: 1 });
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
  const api = installFakeApi();
  const { user, router } = renderApp(PATH);
  await fillOrderer(user, "ha@");
  await user.click(await submit());
  expect(await screen.findByText("Vui lòng nhập email hợp lệ.")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(PATH);
  expect(api.requests).toHaveLength(0);
});

test("double click places exactly one order and clears cart and draft", async () => {
  const api = installFakeApi();
  const { user, router } = renderApp(PATH);
  await fillOrderer(user);
  await user.dblClick(await submit());
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/thanh-cong/token-1"));
  await waitFor(() => expect(draftStore.get().delivery).toEqual({}));
  expect(localStorage.getItem("flowershop.cart")).toBe("[]");
  expect(api.requests).toHaveLength(1);
  expect(api.requests[0]).toMatchObject({
    items: [{ product_id: 1, size: "vua", qty: 1 }],
    pay_mode: "deposit",
    expected_total: 680_000,
    orderer: { name: "Thu Hà", phone: "0908 112 233", email: "ha@example.com" },
  });
});

test("a retry after the answer was lost sends the same request id and creates no second order", async () => {
  const api = installFakeApi();
  const { user, router } = renderApp(PATH);
  await fillOrderer(user);
  const working = globalThis.fetch;
  let failOnce = true;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await working(input, init);
    if (failOnce && init?.method === "POST") {
      // Server đã tạo đơn nhưng câu trả lời không về tới trình duyệt.
      failOnce = false;
      throw new TypeError("network down");
    }
    return response;
  });
  await user.click(await submit());
  expect(await screen.findByText("Không đặt được đơn, vui lòng thử lại.")).toBeInTheDocument();
  await user.click(await submit());
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/thanh-cong/token-1"));
  expect(api.requests).toHaveLength(2);
  expect(api.requests[1]).toEqual(api.requests[0]);
  expect(api.orders).toHaveLength(1);
});

test("a refusal from the server returns to step 2 with its reason and the data", async () => {
  installFakeApi({ rejectOrder: "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác." });
  const { user, router } = renderApp(PATH);
  await fillOrderer(user);
  await user.click(await submit());
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/giao-hang"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Ngày này tiệm đã nhận đủ đơn");
  expect(screen.getByLabelText(/Tên người nhận/)).toHaveValue("Minh Anh");
  expect(draftStore.get().orderer.email).toBe("ha@example.com");
});

test("the schedule is checked again when the page opens", async () => {
  vi.setSystemTime(shopTime("2026-12-15 10:00").toDate());
  const { router } = renderApp(PATH);
  await waitFor(() => expect(router.state.location.pathname).toBe("/dat-hang/giao-hang"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Cần đặt trước ít nhất 24 giờ so với giờ nhận.");
});

test("while the shop config cannot be read there is a retry, not a guessed fee", async () => {
  installFakeApi({ failing: "/shop/config" });
  renderApp(PATH);
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Đặt đơn" })).not.toBeInTheDocument();
});
