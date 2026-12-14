import { screen } from "@testing-library/react";
import { clearCart } from "@/shared/cart/cart";
import { installFakeApi } from "@/test/fakeApi";
import { PRODUCTS } from "@/test/mockCatalog";
import { renderApp } from "@/test/renderApp";

beforeEach(() => {
  localStorage.clear();
  clearCart();
});

test("a product sold in one size only adds that size", async () => {
  const onlyLarge = { ...PRODUCTS[0], id: "9", slug: "mot-co", sizes: [PRODUCTS[0].sizes[2]] };
  installFakeApi({ products: [onlyLarge] });
  const { user } = renderApp("/mau-hoa/mot-co");
  expect(await screen.findByTestId("price")).toHaveTextContent("920.000đ");
  await user.click(screen.getByRole("button", { name: "Thêm vào giỏ hàng" }));
  expect(JSON.parse(localStorage.getItem("flowershop.cart")!)).toEqual([{ productId: "9", sizeId: "lon", qty: 1 }]);
});

test("an empty shop still renders the home page and the catalog", async () => {
  installFakeApi({ products: [] });
  const home = renderApp("/");
  expect((await screen.findAllByText("0 mẫu hoa")).length).toBe(4);
  home.unmount();
  renderApp("/mau-hoa");
  expect(await screen.findByText("Hiển thị 0 mẫu hoa")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("an unreachable server shows the retry button", async () => {
  installFakeApi({ failing: "/catalog/products" });
  renderApp("/mau-hoa");
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
});
