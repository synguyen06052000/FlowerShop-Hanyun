import { screen, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, signedIn } from "@/test/fakeAdminApi";

const CONFIG = {
  delivery_open: "07:00", delivery_close: "21:00", working_open: "08:00", working_close: "20:00",
  shipping_fee: 30000, bank: { name: "", account_number: "", account_holder: "" },
};

test("the admin shell carries the shop's identity and working hours", async () => {
  installFakeAdminApi({ ...signedIn(), "GET /admin/orders": () => [], "GET /shop/config": () => CONFIG });
  renderAdmin("/admin/don-hang");
  const menu = await screen.findByRole("navigation", { name: "Menu quản trị" });
  expect(screen.getByRole("heading", { name: "Hanyun Admin" })).toBeInTheDocument();
  expect(screen.getByText("Quản trị tiệm hoa")).toBeInTheDocument();
  expect(await screen.findByText("08:00 – 20:00 (GMT+7)")).toBeInTheDocument();
  expect(within(menu).queryByText(/Thanh toán/)).not.toBeInTheDocument();
  expect(screen.getByText("CT")).toBeInTheDocument(); // chữ viết tắt của "Chủ tiệm"
});
