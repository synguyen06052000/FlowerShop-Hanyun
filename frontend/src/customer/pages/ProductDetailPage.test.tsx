import { screen } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

const open = () => renderApp("/mau-hoa/hong-pastel-ban-mai");

test("choosing a size changes the price and note", async () => {
  const { user } = open();
  expect(await screen.findByRole("heading", { name: "Bó Hồng Pastel Ban Mai" })).toBeInTheDocument();
  expect(screen.getByTestId("price")).toHaveTextContent("650.000đ");
  await user.click(screen.getByRole("button", { name: /Size Lớn/ }));
  expect(screen.getByTestId("price")).toHaveTextContent("920.000đ");
  expect(screen.getByText("38 cành • Cao ~62cm")).toBeInTheDocument();
});

test("adding to the cart updates the header count", async () => {
  const { user } = open();
  await user.click(await screen.findByRole("button", { name: "Tăng số lượng" }));
  await user.click(screen.getByRole("button", { name: "Thêm vào giỏ hàng" }));
  expect(screen.getByText("Đã thêm vào giỏ hàng")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Giỏ hàng có 2 sản phẩm" })).toBeInTheDocument();
});

test("thumbnails switch the main photo", async () => {
  const { user } = open();
  const main = await screen.findByRole("img", { name: "Bó Hồng Pastel Ban Mai — góc chính" });
  await user.click(screen.getByRole("button", { name: "Xem ảnh 2" }));
  expect(main).toHaveAttribute("src", "/images/bouquet_detail_closeup.jpg");
});

test("unknown product shows not found", async () => {
  renderApp("/mau-hoa/khong-co");
  expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" })).toBeInTheDocument();
});
