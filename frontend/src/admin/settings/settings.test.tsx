import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";

const SETTINGS = {
  delivery_open: "07:00",
  delivery_close: "21:00",
  working_open: "07:00",
  working_close: "21:00",
  default_order_limit: 10,
  shipping_fee: 30000,
  bank_name: "Ngân hàng thử",
  bank_account_number: "0123456789",
  bank_account_holder: "TIEM HOA",
};

const setup = (extra: Parameters<typeof installFakeAdminApi>[0] = {}) =>
  installFakeAdminApi({
    ...signedIn(),
    "GET /admin/shop/settings": () => SETTINGS,
    "PUT /admin/shop/settings": ({ body }) => body,
    ...extra,
  });

const time = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("shows the current settings", async () => {
  setup();
  renderAdmin("/admin/cau-hinh");
  expect(await screen.findByLabelText("Phí giao mặc định")).toHaveValue("30000");
  expect(screen.getByLabelText("Giờ giao từ")).toHaveValue("07:00");
  expect(screen.getByLabelText("Số đơn tối đa mỗi ngày")).toHaveValue("10");
  expect(screen.getByLabelText("Số tài khoản")).toHaveValue("0123456789");
});

test("saves every field, including the bank account", async () => {
  const api = setup();
  const { user } = renderAdmin("/admin/cau-hinh");
  const holder = await screen.findByLabelText("Chủ tài khoản");
  await user.clear(holder);
  await user.type(holder, "  CHU TIEM  ");
  time("Giờ giao đến", "20:30");
  const fee = screen.getByLabelText("Phí giao mặc định");
  await user.clear(fee);
  await user.type(fee, "35000");
  await user.click(screen.getByRole("button", { name: "Lưu cấu hình" }));
  await waitFor(() => expect(api.last("PUT", "/admin/shop/settings")).toBeDefined());
  expect(api.last("PUT", "/admin/shop/settings")!.body).toEqual({
    ...SETTINGS,
    delivery_close: "20:30",
    shipping_fee: 35000,
    bank_account_holder: "CHU TIEM",
  });
  expect(await screen.findByText("Đã lưu cấu hình.")).toBeInTheDocument();
});

test("refuses an opening time after the closing time, and a huge fee, without calling the server", async () => {
  const api = setup();
  const { user } = renderAdmin("/admin/cau-hinh");
  await screen.findByLabelText("Phí giao mặc định");
  time("Giờ giao từ", "22:00");
  await user.click(screen.getByRole("button", { name: "Lưu cấu hình" }));
  expect(await screen.findByText("Giờ mở cửa phải trước giờ đóng cửa.")).toBeInTheDocument();

  time("Giờ giao từ", "07:00");
  const fee = screen.getByLabelText("Phí giao mặc định");
  await user.clear(fee);
  await user.type(fee, "99999999");
  await user.click(screen.getByRole("button", { name: "Lưu cấu hình" }));
  expect(await screen.findByText("Phí giao từ 0đ đến 10.000.000đ.")).toBeInTheDocument();
  expect(api.calls.some((c) => c.method === "PUT")).toBe(false);
});

test("a server refusal is shown word for word", async () => {
  setup({ "PUT /admin/shop/settings": () => reply(422, { detail: "Giờ mở cửa phải trước giờ đóng cửa" }) });
  const { user } = renderAdmin("/admin/cau-hinh");
  await screen.findByLabelText("Phí giao mặc định");
  await user.click(screen.getByRole("button", { name: "Lưu cấu hình" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Giờ mở cửa phải trước giờ đóng cửa");
});

test("a special day: shows what applies, saves only what differs, and goes back to the default", async () => {
  const api = setup({
    "GET /shop/days/:day": ({ params }) => ({ date: params.day, delivery_open: "07:00", delivery_close: "21:00", order_limit: 10 }),
    "PUT /admin/shop/days/:day": ({ params, body }) => ({
      date: params.day,
      delivery_open: body.delivery_open ?? "07:00",
      delivery_close: body.delivery_close ?? "21:00",
      order_limit: body.order_limit ?? 10,
    }),
    "DELETE /admin/shop/days/:day": () => undefined,
  });
  const { user } = renderAdmin("/admin/cau-hinh");
  await screen.findByLabelText("Phí giao mặc định");
  const section = screen.getByRole("region", { name: "Ngày đặc biệt" });
  fireEvent.change(within(section).getByLabelText("Ngày"), { target: { value: "2099-02-14" } });
  expect(await within(section).findByLabelText("Giao đến")).toHaveValue("21:00");

  fireEvent.change(within(section).getByLabelText("Giao đến"), { target: { value: "18:00" } });
  await user.click(within(section).getByRole("button", { name: "Lưu cho ngày này" }));
  await waitFor(() => expect(api.last("PUT", "/admin/shop/days/2099-02-14")).toBeDefined());
  expect(api.last("PUT", "/admin/shop/days/2099-02-14")!.body).toEqual({
    delivery_open: null,
    delivery_close: "18:00",
    order_limit: null,
  });

  await user.click(within(section).getByRole("button", { name: "Dùng cấu hình mặc định" }));
  await waitFor(() => expect(api.last("DELETE", "/admin/shop/days/2099-02-14")).toBeDefined());
});
