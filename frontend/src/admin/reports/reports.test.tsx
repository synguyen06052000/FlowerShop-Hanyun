import { screen, waitFor, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";
import { ledger, order } from "../orders/orderFixture";
import { dashboard, EMPTY_DASHBOARD } from "./reportFixture";

type Routes = Parameters<typeof installFakeAdminApi>[0];

const install = (extra: Routes = {}) =>
  installFakeAdminApi({ ...signedIn(), "GET /admin/dashboard": () => dashboard(), ...extra });

// Tìm theo chữ rồi leo lên: tìm theo vai trò trên trang lớn này rất chậm ở jsdom.
const rowOf = async (code: string) => (await screen.findByText(code)).closest("tr")!;
const card = async (name: string) => screen.findByRole("region", { name });

test("dashboard shows today's work and money", async () => {
  install();
  renderAdmin("/admin/dashboard");
  expect(await card("Đơn giao hôm nay")).toHaveTextContent("18");
  expect(await card("Đơn giao hôm nay")).toHaveTextContent("12 đã hoàn thành");
  expect(await card("Chờ xác nhận")).toHaveTextContent("5");
  expect(await card("Đang chuẩn bị")).toHaveTextContent("7");
  expect(await card("Đang giao")).toHaveTextContent("4");
  expect(await card("Doanh thu hôm nay")).toHaveTextContent("1.360.000đ");
  expect(await card("Doanh thu hôm nay")).toHaveTextContent("+100% so với hôm qua");
  expect(await card("Doanh thu tháng 2")).toHaveTextContent("186.400.000đ");
  expect(await card("Đã thu trong tháng")).toHaveTextContent("142.300.000đ");
  expect(await card("Còn phải thu")).toHaveTextContent("38.900.000đ");
  expect(await card("Đã hoàn trong tháng")).toHaveTextContent("5.200.000đ");
  expect(await card("Đã hoàn trong tháng")).toHaveTextContent("4 lần hoàn");
  expect(await card("Cần hoàn")).toHaveTextContent("203.000đ");
  expect(await card("Đơn theo trạng thái")).toHaveTextContent(/Hoàn thành \(7 ngày\)\s*64/);
  expect(screen.getByRole("list", { name: "Doanh thu 7 ngày gần nhất" })).toHaveTextContent("10/02");
  expect(await card("Bán chạy tháng 2")).toHaveTextContent("Bó Hồng Pastel");
});

test("dashboard lists orders about to expire with the time left", async () => {
  install();
  renderAdmin("/admin/dashboard");
  expect(await rowOf("HY990210AB2K")).toHaveTextContent("Phạm Thảo");
  expect(await rowOf("HY990210AB2K")).toHaveTextContent("399.000đ");
  expect(await rowOf("HY990210AB2K")).toHaveTextContent("Còn 18 phút");
  expect(await rowOf("HY0002")).toHaveTextContent("Còn 1 giờ 15 phút");
  expect(await rowOf("HY0003")).toHaveTextContent("Quá hạn");
});

test("collecting money from the dashboard opens the order and refreshes on close", async () => {
  const api = install({
    "GET /admin/orders/:id": () => order(),
    "GET /admin/orders/:id/payments": () => ledger(),
  });
  const { user } = renderAdmin("/admin/dashboard");
  const row = await rowOf("HY990210AB2K");
  await user.click(within(row).getByText("Xác nhận thu"));
  await screen.findByText("Người nhận");
  const drawer = document.querySelector<HTMLElement>(".ant-drawer")!;
  expect(api.last("GET", "/admin/orders/1")).toBeDefined();
  const loads = () => api.calls.filter((c) => c.path === "/admin/dashboard").length;
  const before = loads();
  await user.click(drawer.querySelector<HTMLElement>(".ant-drawer-close")!);
  await waitFor(() => expect(loads()).toBeGreaterThan(before));
});

test("an order that cannot be opened shows the reason", async () => {
  install({ "GET /admin/orders/:id": () => reply(404, { detail: "Không tìm thấy đơn" }) });
  const { user } = renderAdmin("/admin/dashboard");
  await user.click(await screen.findByText("HY990210AB2K"));
  expect(await screen.findByText("Không tìm thấy đơn")).toBeInTheDocument();
});

test("an empty shop still gets a dashboard", async () => {
  install({ "GET /admin/dashboard": () => EMPTY_DASHBOARD });
  renderAdmin("/admin/dashboard");
  expect(await screen.findByText("Không có đơn nào đang chờ thanh toán.")).toBeInTheDocument();
  expect(screen.getByText("Chưa có đơn nào trong tháng này.")).toBeInTheDocument();
  expect(await card("Doanh thu hôm nay")).not.toHaveTextContent("so với hôm qua");
  expect(screen.queryByRole("region", { name: "Cần hoàn" })).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent("NaN");
});

test("a failed load says why and can be retried", async () => {
  let fail = true;
  install({ "GET /admin/dashboard": () => (fail ? reply(500) : dashboard()) });
  const { user } = renderAdmin("/admin/dashboard");
  expect(await screen.findByRole("alert")).toHaveTextContent("Máy chủ đang gặp lỗi");
  fail = false;
  await user.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await card("Đơn giao hôm nay")).toHaveTextContent("18");
});

test("the admin area opens on the dashboard", async () => {
  install();
  renderAdmin("/admin");
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  const menu = screen.getByRole("navigation", { name: "Menu quản trị" });
  expect(within(menu).getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/admin/dashboard");
});
