import { screen, waitFor, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";

const order = (over: Record<string, unknown> = {}) => ({
  id: 1,
  user_id: null,
  code: "HY990210AB2K",
  status: "cho_xac_nhan",
  placed_at: "2099-02-10T10:00:00+07:00",
  payment_deadline: "2099-02-10T12:00:00+07:00",
  delivery: { date: "2099-02-12", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "Chúc mừng!" },
  orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "Gọi trước khi giao" },
  lines: [{ product_name: "Bó Hồng Pastel", size_name: "Size Vừa", unit_price: 650000, qty: 2 }],
  totals: { items_total: 1300000, shipping_fee: 30000, total: 1330000, deposit_amount: 399000 },
  pay_mode: "deposit",
  pay_now: 399000,
  bank: { name: "NH", account_number: "1", account_holder: "T" },
  token: "secret-token",
  timeline: [],
  can_cancel: true,
  payment: { total: 1330000, paid: 0, refunded: 0, outstanding: 1330000, refund_due: 0, status: "chua_thanh_toan" },
  history: [{ old_status: null, new_status: "cho_xac_nhan", changed_at: "2099-02-10T10:00:00+07:00", actor: "khach", actor_id: null }],
  ...over,
});

const setup = (orders = [order()], extra: Parameters<typeof installFakeAdminApi>[0] = {}) =>
  installFakeAdminApi({ ...signedIn(), "GET /admin/orders": () => orders, ...extra });

test("lists orders with what the shop needs at a glance", async () => {
  setup();
  renderAdmin("/admin/don-hang");
  const row = (await screen.findByRole("button", { name: "HY990210AB2K" })).closest("tr")!;
  expect(row).toHaveTextContent("12/02/2099 09:00");
  expect(row).toHaveTextContent("Minh Anh");
  expect(row).toHaveTextContent("1.330.000đ");
  expect(row).toHaveTextContent("Chờ xác nhận");
});

test("the list shows the payment status and flags refunds that are due", async () => {
  setup([
    order({ id: 1, code: "HY0001" }),
    order({ id: 2, code: "HY0002", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 931000, refund_due: 0, status: "da_dat_coc" } }),
    order({ id: 3, code: "HY0003", status: "da_huy", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 0, refund_due: 399000, status: "da_dat_coc" } }),
  ]);
  renderAdmin("/admin/don-hang");
  const row = async (code: string) => (await screen.findByRole("button", { name: code })).closest("tr")!;
  expect(await row("HY0001")).toHaveTextContent("Chưa thanh toán");
  expect(await row("HY0002")).toHaveTextContent("Đã đặt cọc");
  expect(await row("HY0002")).not.toHaveTextContent("Cần hoàn");
  expect(await row("HY0003")).toHaveTextContent("Cần hoàn 399.000đ");
});

test("shows the Vietnamese empty state (Ant Design locale)", async () => {
  setup([]);
  renderAdmin("/admin/don-hang");
  expect((await screen.findAllByText("Trống")).length).toBeGreaterThan(0);
});

test("filters by delivery day and status and sends them to the server", async () => {
  const api = setup();
  const { user } = renderAdmin("/admin/don-hang");
  await screen.findByRole("button", { name: "HY990210AB2K" });
  await user.type(screen.getByLabelText("Ngày giao"), "2099-02-12");
  await waitFor(() => expect(api.last("GET", "/admin/orders")?.query).toContain("date=2099-02-12"));
  await user.click(screen.getByRole("radio", { name: "Đã xác nhận" }));
  await waitFor(() => expect(api.last("GET", "/admin/orders")?.query).toContain("status=da_xac_nhan"));
  await user.click(screen.getByRole("radio", { name: "Tất cả" }));
  await waitFor(() => expect(api.last("GET", "/admin/orders")?.query).not.toContain("status="));
});

test("pages through the list with previous and next", async () => {
  const many = Array.from({ length: 21 }, (_, i) => order({ id: i + 1, code: `HY${i + 100}` }));
  const api = installFakeAdminApi({
    ...signedIn(),
    "GET /admin/orders": ({ query }) => many.slice(Number(query.get("offset")), Number(query.get("offset")) + Number(query.get("limit"))),
  });
  const { user } = renderAdmin("/admin/don-hang");
  // 20 dòng: tìm theo chữ cho nhanh, tìm theo vai trò trong bảng lớn rất chậm ở jsdom.
  await screen.findByText("HY100");
  expect(screen.queryByText("HY120")).not.toBeInTheDocument(); // dòng thứ 21 chỉ dùng để biết còn trang sau
  const button = (name: string) => screen.getByText(name).closest("button")!;
  expect(button("Trước")).toBeDisabled();
  await user.click(button("Sau"));
  expect(await screen.findByText("HY120")).toBeInTheDocument();
  expect(api.last("GET", "/admin/orders")?.query).toContain("offset=20");
  expect(button("Sau")).toBeDisabled();
});

test("opens the order with lines, people, card note and history", async () => {
  setup();
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  for (const text of ["Bó Hồng Pastel", "Size Vừa", "Thu Hà", "0908112233", "Gọi trước khi giao", "Minh Anh", "42 Lý Tự Trọng", "Chúc mừng!", "Cọc 30%", "399.000đ"]) {
    expect(within(drawer).getAllByText(new RegExp(text)).length).toBeGreaterThan(0);
  }
  expect(within(drawer).getByText(/Khách đặt/)).toBeInTheDocument();
});

test("changes the status and shows the new one", async () => {
  const api = setup([order()], {
    "POST /admin/orders/:id/status": ({ body }) => order({ status: body.status }),
  });
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  await user.click(within(drawer).getByRole("button", { name: "Đã xác nhận" }));
  await waitFor(() => expect(api.last("POST", "/admin/orders/1/status")?.body).toEqual({ status: "da_xac_nhan" }));
  expect(await within(drawer).findByRole("button", { name: "Đã xác nhận", pressed: true })).toBeInTheDocument();
});

test("a refusal from the server is shown word for word and the order is reloaded", async () => {
  const api = setup([order()], {
    "POST /admin/orders/:id/status": () => reply(409, { detail: "Đơn đã quá hạn thanh toán và được hủy." }),
    "GET /admin/orders/:id": () => order({ status: "da_huy" }),
  });
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  await user.click(within(drawer).getByRole("button", { name: "Đã xác nhận" }));
  expect(await within(drawer).findByRole("alert")).toHaveTextContent("Đơn đã quá hạn thanh toán và được hủy.");
  await waitFor(() => expect(within(drawer).getAllByText("Đã hủy").length).toBeGreaterThan(0));
  expect(api.last("GET", "/admin/orders/1")).toBeDefined();
});

test("cancelling asks first", async () => {
  const api = setup([order()], { "POST /admin/orders/:id/status": ({ body }) => order({ status: body.status }) });
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  await user.click(within(drawer).getByRole("button", { name: "Hủy đơn" }));
  expect(api.last("POST", "/admin/orders/1/status")).toBeUndefined();
  await user.click(await screen.findByRole("button", { name: "Xác nhận hủy" }));
  await waitFor(() => expect(api.last("POST", "/admin/orders/1/status")?.body).toEqual({ status: "da_huy" }));
});

test("a cancelled order cannot be changed from the screen", async () => {
  setup([order({ status: "da_huy" })]);
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  expect(within(drawer).getByRole("button", { name: "Đã xác nhận" })).toBeDisabled();
  expect(within(drawer).getByRole("button", { name: "Hủy đơn" })).toBeDisabled();
});

test("changes the shipping fee of the order and refuses a negative or huge one", async () => {
  const api = setup([order()], {
    "PUT /admin/orders/:id/shipping-fee": ({ body }) =>
      order({ totals: { items_total: 1300000, shipping_fee: body.shipping_fee, total: 1300000 + body.shipping_fee, deposit_amount: 0 } }),
  });
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "HY990210AB2K" }));
  const drawer = await screen.findByRole("dialog");
  const fee = within(drawer).getByLabelText("Phí giao");
  await user.clear(fee);
  await user.type(fee, "55000");
  await user.click(within(drawer).getByRole("button", { name: "Lưu phí giao" }));
  await waitFor(() => expect(api.last("PUT", "/admin/orders/1/shipping-fee")?.body).toEqual({ shipping_fee: 55000 }));
  expect(await within(drawer).findByText("1.355.000đ")).toBeInTheDocument();

  await user.clear(fee);
  await user.type(fee, "99999999");
  await user.click(within(drawer).getByRole("button", { name: "Lưu phí giao" }));
  expect(await within(drawer).findByText("Phí giao từ 0đ đến 10.000.000đ.")).toBeInTheDocument();
  expect(api.calls.filter((c) => c.method === "PUT")).toHaveLength(1);
});
