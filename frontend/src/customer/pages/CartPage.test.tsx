import { screen, within } from "@testing-library/react";
import { addToCart, clearCart } from "@/shared/cart/cart";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

beforeEach(() => {
  localStorage.clear();
  clearCart();
});

const fill = () => {
  addToCart({ productId: "1", sizeId: "vua", qty: 1 });
  addToCart({ productId: "2", sizeId: "nho", qty: 1 });
};
const summary = () => screen.getByRole("region", { name: "Tóm tắt đơn" });

test("empty cart invites to choose flowers", async () => {
  renderApp("/gio-hang");
  expect(await screen.findByRole("heading", { name: "Giỏ hàng đang trống" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Chọn mẫu hoa" })).toHaveAttribute("href", "/mau-hoa");
  expect(screen.queryByRole("link", { name: "Tiếp tục" })).not.toBeInTheDocument();
});

test("shows totals that follow quantity and removal", async () => {
  fill();
  const { user } = renderApp("/gio-hang");
  expect(await screen.findByText("Size Nhỏ • Đơn giá 520.000đ")).toBeInTheDocument();
  expect(summary()).toHaveTextContent("1.200.000đ"); // 650 + 520 + 30
  const tulip = screen.getByRole("group", { name: "Số lượng Bó Tulip Phấn Hà Lan Size Nhỏ" });
  await user.click(within(tulip).getByRole("button", { name: "Tăng số lượng" }));
  expect(summary()).toHaveTextContent("1.720.000đ");
  await user.click(screen.getByRole("button", { name: "Xóa Bó Tulip Phấn Hà Lan Size Nhỏ" }));
  expect(summary()).toHaveTextContent("680.000đ");
});

test("step 1 of 4: later steps are not clickable, continue goes to delivery", async () => {
  fill();
  renderApp("/gio-hang");
  const progress = await screen.findByRole("navigation", { name: "Tiến độ đặt hàng" });
  expect(within(progress).queryByRole("link")).not.toBeInTheDocument();
  expect(screen.getByText("Bước 1/4 · Giỏ hàng")).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Tiếp tục" })).toHaveAttribute("href", "/dat-hang/giao-hang");
});

test("the fee comes from the server: a failed config shows a retry, not a guessed fee", async () => {
  fill();
  installFakeApi({ failing: "/shop/config" });
  renderApp("/gio-hang");
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Tóm tắt đơn" })).not.toBeInTheDocument();
});
