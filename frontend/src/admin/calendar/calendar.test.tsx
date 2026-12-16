import { screen, waitFor } from "@testing-library/react";
import { order } from "@/admin/orders/orderFixture";
import { installFakeAdminApi, renderAdmin, signedIn } from "@/test/fakeAdminApi";

const CONFIG = {
  delivery_open: "07:00", delivery_close: "21:00", working_open: "07:00", working_close: "21:00", shipping_fee: 30000,
  bank: { name: "", account_number: "", account_holder: "" },
};

const at = (id: number, date: string, time: string, status: string, over: Record<string, unknown> = {}) =>
  order({
    id,
    code: `HY${id}`,
    status,
    delivery: { date, time, name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng, Quận 1", card: "" },
    lines: [{ product_name: "Hồng Pastel", size_name: "Size Vừa", unit_price: 650000, qty: 1 }],
    ...over,
  });

const ORDERS = [
  at(1, "2099-02-12", "09:00", "da_xac_nhan"),
  at(2, "2099-02-12", "16:00", "hoan_thanh"),
  at(3, "2099-02-13", "13:00", "dang_chuan_bi", { lines: [{ product_name: "Tulip", size_name: "Size Nhỏ", unit_price: 1, qty: 3 }] }),
  at(4, "2099-02-13", "13:00", "da_huy"),
  at(5, "2099-02-20", "10:00", "cho_xac_nhan"),
];

const setup = () =>
  installFakeAdminApi({
    ...signedIn(),
    "GET /shop/config": () => CONFIG,
    "GET /admin/orders": ({ query }) =>
      ORDERS.filter((o) => o.delivery.date >= query.get("delivery_from")! && o.delivery.date <= query.get("delivery_to")!),
    "GET /admin/orders/:id": ({ params }) => ORDERS.find((o) => String(o.id) === params.id),
    "GET /admin/orders/:id/payments": () => ({ summary: ORDERS[0].payment, entries: [] }),
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Thứ Năm, 8 giờ sáng giờ Việt Nam.
  vi.setSystemTime(new Date("2099-02-12T08:00:00+07:00"));
});
afterEach(() => vi.useRealTimers());

const ranges = (api: ReturnType<typeof setup>) =>
  api.calls.filter((c) => c.path === "/admin/orders").map((c) => `${new URLSearchParams(c.query).get("delivery_from")}..${new URLSearchParams(c.query).get("delivery_to")}`);

const card = async (code: string) => (await screen.findByText(code)).closest("button")!;

test("the week view groups orders by time slot and flags the ones at risk", async () => {
  const api = setup();
  renderAdmin("/admin/lich-giao");
  expect(await card("HY1")).toHaveTextContent("09:00");
  expect(await card("HY1")).toHaveTextContent("Hồng Pastel • Quận 1");
  expect(await card("HY1")).toHaveTextContent("Nguy cơ trễ (Chưa chuẩn bị)");
  expect(await card("HY2")).toHaveTextContent("Hoàn thành");
  expect(await card("HY3")).toHaveTextContent("3 bó hoa • Quận 1");
  expect(await card("HY3")).toHaveTextContent("Đang chuẩn bị");
  expect(screen.queryByText("HY4")).not.toBeInTheDocument();
  expect(screen.getByText("1 đơn nguy cơ trễ hôm nay")).toBeInTheDocument();
  expect(screen.getByText("Tuần 09/02 – 15/02/2099")).toBeInTheDocument();
  expect(screen.getByText("07:00 – 11:00")).toBeInTheDocument();
  expect(screen.getByText("15:00 – 21:00")).toBeInTheDocument();
  expect(screen.getByText("Hôm nay • 12/02")).toBeInTheDocument();
  expect(ranges(api)).toContain("2099-02-09..2099-02-15");
});

test("switches to day and month, moves between periods and returns to today", async () => {
  const api = setup();
  const { user } = renderAdmin("/admin/lich-giao");
  await card("HY1");
  await user.click(screen.getByText("Sau"));
  expect(await card("HY5")).toHaveTextContent("Chờ xác nhận");
  await user.click(screen.getByText("Ngày"));
  await waitFor(() => expect(ranges(api)).toContain("2099-02-19..2099-02-19"));
  await user.click(screen.getByText("Hôm nay"));
  await waitFor(() => expect(screen.queryByText("HY3")).not.toBeInTheDocument());
  expect(await card("HY1")).toBeInTheDocument();
  await user.click(screen.getByText("Tháng"));
  const day = (await screen.findByText("2 đơn")).closest("button")!;
  expect(day).toHaveTextContent("12");
  expect(day).toHaveTextContent("1 nguy cơ trễ");
  expect(ranges(api)).toContain("2099-02-01..2099-02-28");
  await user.click(day);
  expect(await card("HY2")).toBeInTheDocument();
});

test("a card opens the order", async () => {
  setup();
  const { user } = renderAdmin("/admin/lich-giao");
  await user.click(await card("HY1"));
  expect(await screen.findByRole("dialog")).toHaveTextContent("HY1");
});
