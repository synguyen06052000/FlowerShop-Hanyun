import { screen, waitFor, within } from "@testing-library/react";
import { order } from "@/admin/orders/orderFixture";
import { installFakeAdminApi, renderAdmin, signedIn } from "@/test/fakeAdminApi";

const CUSTOMERS = [
  { email: "ha@example.com", name: "Trần Thu Hà", phone: "0908112233", is_member: true, order_count: 4, total_spent: 4860000 },
  { email: "bao@example.com", name: "Lê Quốc Bảo", phone: "0918224567", is_member: false, order_count: 1, total_spent: 1250000 },
];

const setup = (customers = CUSTOMERS) =>
  installFakeAdminApi({
    ...signedIn(),
    "GET /admin/customers": ({ query }) => customers.filter((c) => c.name.includes(query.get("q") ?? "")),
    "GET /admin/orders": ({ query }) =>
      query.get("orderer_email") === "ha@example.com"
        ? [order({ id: 1, code: "HY0001" }), order({ id: 2, code: "HY0002", status: "hoan_thanh" })]
        : [order({ id: 3, code: "HY0003" })],
    "GET /admin/orders/:id/payments": () => ({ summary: order().payment, entries: [] }),
  });

// Cùng dòng chữ còn xuất hiện ở khung bên phải nên chỉ lấy cái nằm trong bảng.
const row = async (text: string) => (await screen.findAllByText(text)).map((el) => el.closest("tr")).find(Boolean)!;

test("lists customers and shows the first one's orders beside the table", async () => {
  setup();
  renderAdmin("/admin/khach-hang");
  const ha = await row("0908112233 • ha@example.com");
  expect(ha).toHaveTextContent("Trần Thu Hà");
  expect(ha).toHaveTextContent("Thành viên");
  expect(ha).toHaveTextContent("4.860.000đ");
  expect(await row("0918224567 • bao@example.com")).toHaveTextContent("Vãng lai");
  const panel = await screen.findByRole("region", { name: "Đơn của khách" });
  expect(within(panel).getByText("4 đơn")).toBeInTheDocument();
  const active = (await within(panel).findByText("HY0001")).closest("button")!;
  expect(active).toHaveTextContent("12/02/2099 • Chưa thanh toán");
  expect(active).toHaveTextContent("1.330.000đ");
  expect(within(panel).getByText("HY0002").closest("button")).toHaveTextContent("Hoàn thành");
});

test("picking another customer shows their orders, and an order opens", async () => {
  setup();
  const { user } = renderAdmin("/admin/khach-hang");
  await user.click(await screen.findByText("Lê Quốc Bảo"));
  const panel = screen.getByRole("region", { name: "Đơn của khách" });
  await user.click(await within(panel).findByText("HY0003"));
  expect(await screen.findByRole("dialog")).toHaveTextContent("HY0003");
});

test("searches on the server, and says when nobody matches", async () => {
  const api = setup();
  const { user } = renderAdmin("/admin/khach-hang");
  await screen.findByText("Lê Quốc Bảo");
  await user.type(screen.getByLabelText("Tìm khách"), "Quốc");
  await waitFor(() => expect(screen.queryByText("0908112233 • ha@example.com")).not.toBeInTheDocument());
  expect(new URLSearchParams(api.last("GET", "/admin/customers")!.query).get("q")).toBe("Quốc");
  await user.type(screen.getByLabelText("Tìm khách"), "zzz");
  expect(await screen.findByText("Không tìm thấy khách nào.")).toBeInTheDocument();
});
