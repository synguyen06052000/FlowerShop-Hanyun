import { screen, within } from "@testing-library/react";
import { addToCart, clearCart, resolveCart } from "@/shared/cart/cart";
import { orderTotals } from "@/shared/checkout/pricing";
import { createOrder } from "@/shared/orders/api";
import { listProducts } from "@/shared/catalog/api";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

const PATH = "/dat-hang/thanh-cong/token-1";
const setNow = (at: string) => vi.setSystemTime(shopTime(at).toDate());

async function place(at = "2026-12-14 14:05", payMode: "deposit" | "full" = "deposit") {
  setNow(at);
  clearCart();
  addToCart({ productId: "1", sizeId: "vua", qty: 1 });
  addToCart({ productId: "2", sizeId: "nho", qty: 1 });
  addToCart({ productId: "3", sizeId: "lon", qty: 1 });
  const lines = resolveCart(JSON.parse(localStorage.getItem("flowershop.cart")!), await listProducts());
  await createOrder({
    requestId: "22222222-2222-4222-8222-222222222222",
    lines,
    delivery: { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
    orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode },
    expectedTotal: orderTotals(lines, 30_000).total,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  localStorage.clear();
  installFakeApi();
});
afterEach(() => vi.useRealTimers());

test("shows transfer details, the deadline and a countdown", async () => {
  await place();
  renderApp(PATH);
  expect(await screen.findByRole("heading", { name: /#HY261214AB1K/ })).toBeInTheDocument();
  const transfer = screen.getByRole("region", { name: "Thông tin chuyển khoản" });
  expect(within(transfer).getByText("627.000đ")).toBeInTheDocument();
  expect(within(transfer).getByText("HY261214AB1K")).toBeInTheDocument();
  expect(within(transfer).getByText("Ngân hàng thử")).toBeInTheDocument();
  expect(screen.queryByText(/Dữ liệu mẫu/)).not.toBeInTheDocument();
  expect(screen.getByText("Hết hạn lúc 16:05 ngày 14/12/2026")).toBeInTheDocument();
  expect(screen.getByRole("timer")).toHaveTextContent("02:00:00");
  expect(screen.getByRole("link", { name: "Xem chi tiết & theo dõi đơn" })).toHaveAttribute("href", "/don-hang/token-1");

  setNow("2026-12-14 14:05:01");
  expect(await screen.findByText("01:59:59", undefined, { timeout: 3000 })).toBeInTheDocument();
});

test("paying in full shows the whole amount", async () => {
  await place("2026-12-14 14:05", "full");
  renderApp(PATH);
  const transfer = await screen.findByRole("region", { name: "Thông tin chuyển khoản" });
  expect(within(transfer).getByText("2.090.000đ")).toBeInTheDocument();
  expect(within(transfer).getByText("Số tiền cần chuyển (đủ 100%)")).toBeInTheDocument();
});

test("copies the account number without spaces", async () => {
  await place();
  const { user } = renderApp(PATH);
  await user.click(await screen.findByRole("button", { name: "Sao chép số tài khoản" }));
  expect(await navigator.clipboard.readText()).toBe("0123456789");
  expect(screen.getByText("Đã sao chép")).toBeInTheDocument();
});

test("a missing clipboard does not crash the page", async () => {
  await place();
  const { user } = renderApp(PATH);
  const button = await screen.findByRole("button", { name: "Sao chép số tài khoản" });
  const spy = vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  await user.click(button);
  expect(screen.queryByText("Đã sao chép")).not.toBeInTheDocument();
  expect(button).toBeInTheDocument();
  spy.mockRestore();
});

test("after the deadline the bank details are hidden", async () => {
  await place();
  setNow("2026-12-14 16:06");
  renderApp(PATH);
  expect(await screen.findByRole("heading", { name: "Đơn đã hết hạn thanh toán" })).toBeInTheDocument();
  expect(screen.queryByText("0123 4567 89")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Sao chép/ })).not.toBeInTheDocument();
});

test("an evening order expires the next morning", async () => {
  await place("2026-12-14 20:30");
  renderApp(PATH);
  expect(await screen.findByText("Hết hạn lúc 08:30 ngày 15/12/2026")).toBeInTheDocument();
});

test("a wrong token shows not found, a server failure offers a retry", async () => {
  setNow("2026-12-14 14:05");
  const view = renderApp("/dat-hang/thanh-cong/khong-co");
  expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" })).toBeInTheDocument();
  view.unmount();
  installFakeApi({ failing: "/orders/by-token" });
  renderApp(PATH);
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
});

test("links to the order detail page by token", async () => {
  await place();
  renderApp(PATH);
  expect(await screen.findByRole("link", { name: /Xem chi tiết/ })).toHaveAttribute("href", "/don-hang/token-1");
});
