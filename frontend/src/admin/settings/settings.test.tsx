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
    "GET /admin/products": () => [],
    "GET /admin/shop/days": () => [],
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
  await user.click(screen.getByText("Lưu thay đổi"));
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
  await user.click(screen.getByText("Lưu thay đổi"));
  expect(await screen.findByText("Giờ mở cửa phải trước giờ đóng cửa.")).toBeInTheDocument();

  time("Giờ giao từ", "07:00");
  const fee = screen.getByLabelText("Phí giao mặc định");
  await user.clear(fee);
  await user.type(fee, "99999999");
  await user.click(screen.getByText("Lưu thay đổi"));
  expect(await screen.findByText("Phí giao từ 0đ đến 10.000.000đ.")).toBeInTheDocument();
  expect(api.calls.some((c) => c.method === "PUT")).toBe(false);
});

test("a server refusal is shown word for word", async () => {
  setup({ "PUT /admin/shop/settings": () => reply(422, { detail: "Giờ mở cửa phải trước giờ đóng cửa" }) });
  const { user } = renderAdmin("/admin/cau-hinh");
  await screen.findByLabelText("Phí giao mặc định");
  await user.click(screen.getByText("Lưu thay đổi"));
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
  const section = screen.getByRole("region", { name: "Chỉnh riêng từng ngày" });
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

test("lays out the cards of the mockup, with the fixed booking rules", async () => {
  setup();
  renderAdmin("/admin/cau-hinh");
  await screen.findByLabelText("Phí giao mặc định");
  for (const title of [
    "Cấu hình vận hành & Tiệm hoa",
    "Lịch giao & Giới hạn mặc định",
    "Giới hạn số lượng theo từng sản phẩm / ngày",
    "Chỉnh riêng từng ngày (Lễ / Tết)",
    "Tài khoản ngân hàng",
    "Chính sách đặt trước",
  ]) {
    expect(screen.getByText(title)).toBeInTheDocument();
  }
  expect(screen.getByText(/tự hủy sau 2 giờ làm việc/)).toBeInTheDocument();
});

test("lists the upcoming special days and opens one for editing", async () => {
  setup({
    "GET /admin/shop/days": () => [
      { date: "2099-02-14", delivery_open: "06:00", delivery_close: "23:00", order_limit: 60 },
      { date: "2099-12-20", delivery_open: "07:00", delivery_close: "21:00", order_limit: 0 },
    ],
    "GET /shop/days/:day": ({ params }) => ({ date: params.day, delivery_open: "06:00", delivery_close: "23:00", order_limit: 60 }),
  });
  const { user } = renderAdmin("/admin/cau-hinh");
  const valentine = (await screen.findByText("14/02/2099")).closest("tr")!;
  expect(valentine).toHaveTextContent("60 đơn");
  expect(valentine).toHaveTextContent("06:00 – 23:00");
  expect(screen.getByText("20/12/2099").closest("tr")).toHaveTextContent("Khóa nhận đơn");
  await user.click(screen.getByText("14/02/2099"));
  expect(screen.getByLabelText("Ngày")).toHaveValue("2099-02-14");
  expect(await screen.findByLabelText("Giao đến")).toHaveValue("23:00");
});

test("edits a product's usual limit and its limit on a chosen day", async () => {
  const product = {
    id: 7, slug: "hong", name: "Hồng Pastel", flowers: "Hồng", description: "", is_active: true, daily_limit: 5,
    category_ids: [1], sizes: [{ id: "vua", name: "Size Vừa", price: 650000, note: "" }], images: [],
  };
  const api = setup({
    "GET /admin/products": () => [product],
    "PUT /admin/products/:id": ({ body }) => ({ ...product, daily_limit: body.daily_limit }),
    "GET /admin/products/:id/days": () => [{ date: "2099-02-14", limit: 40 }],
    "PUT /admin/products/:id/days/:day": ({ params, body }) => ({ date: params.day, limit: body.limit }),
    "DELETE /admin/products/:id/days/:day": () => undefined,
  });
  const { user } = renderAdmin("/admin/cau-hinh");
  const usual = await screen.findByLabelText("Mặc định của Hồng Pastel");
  await user.clear(usual);
  await user.type(usual, "12{Enter}");
  await waitFor(() => expect(api.last("PUT", "/admin/products/7")?.body.daily_limit).toBe(12));
  expect(api.last("PUT", "/admin/products/7")!.body.sizes).toEqual([{ id: "vua", price: 650000, note: "" }]);

  fireEvent.change(screen.getByLabelText("Xem giới hạn ngày"), { target: { value: "2099-02-14" } });
  const onDay = await screen.findByLabelText("Ngày 14/02/2099 của Hồng Pastel");
  await waitFor(() => expect(onDay).toHaveValue("40"));
  await user.clear(onDay);
  await user.tab();
  await waitFor(() => expect(api.last("DELETE", "/admin/products/7/days/2099-02-14")).toBeDefined());
});

test("a limit that failed to save can be sent again, and clearing the usual limit puts it back", async () => {
  const product = {
    id: 7, slug: "hong", name: "Hồng Pastel", flowers: "Hồng", description: "", is_active: true, daily_limit: 5,
    category_ids: [1], sizes: [{ id: "vua", name: "Size Vừa", price: 650000, note: "" }], images: [],
  };
  let puts = 0;
  setup({
    "GET /admin/products": () => [product],
    "PUT /admin/products/:id": ({ body }) =>
      ++puts === 1 ? reply(500, { detail: "Lỗi máy chủ" }) : { ...product, daily_limit: body.daily_limit },
  });
  const { user } = renderAdmin("/admin/cau-hinh");
  const usual = await screen.findByLabelText("Mặc định của Hồng Pastel");
  await user.clear(usual);
  await user.type(usual, "12{Enter}");
  await screen.findByRole("alert");
  await user.type(usual, "{Enter}");
  await waitFor(() => expect(puts).toBe(2));

  const again = screen.getByLabelText("Mặc định của Hồng Pastel");
  await user.clear(again);
  await user.tab();
  await waitFor(() => expect(screen.getByLabelText("Mặc định của Hồng Pastel")).not.toHaveValue(""));
});
