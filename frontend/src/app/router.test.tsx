import { screen, within } from "@testing-library/react";
import { installFakeAdminApi, reply } from "@/test/fakeAdminApi";
import { renderApp } from "@/test/renderApp";

// Nạp sẵn: lần import Ant Design đầu tiên trong jsdom mất vài giây, lâu hơn timeout của findBy.
beforeAll(async () => {
  await import("@/admin/AdminApp");
}, 60_000);

test("customer pages have the shop header and footer", async () => {
  renderApp("/");
  const header = await screen.findByRole("banner");
  expect(header).toHaveTextContent("Hanyun");
  expect(within(header).getByRole("link", { name: /Giỏ hàng/ })).toHaveAttribute("href", "/gio-hang");
  expect(screen.getByRole("contentinfo")).toHaveTextContent("0903 842 168");
});

test("mobile menu opens and closes", async () => {
  const { user } = renderApp("/");
  const toggle = await screen.findByRole("button", { name: "Mở menu điều hướng" });
  expect(screen.queryByRole("navigation", { name: "Menu di động" })).not.toBeInTheDocument();
  await user.click(toggle);
  const menu = screen.getByRole("navigation", { name: "Menu di động" });
  await user.click(within(menu).getByRole("link", { name: "Tra cứu đơn" }));
  expect(screen.queryByRole("navigation", { name: "Menu di động" })).not.toBeInTheDocument();
});

test.each(["/tra-cuu", "/tai-khoan", "/don-hang/HY26121401"])("%s is not built yet", async (path) => {
  renderApp(path);
  expect(await screen.findByRole("heading", { name: "Đang phát triển" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
});

test("unknown address shows the not found page", async () => {
  renderApp("/khong-co");
  expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" })).toBeInTheDocument();
});

test("admin at /admin asks for sign-in", async () => {
  installFakeAdminApi({ "GET /auth/me": () => reply(401, { detail: "Chưa đăng nhập" }) });
  renderApp("/admin");
  expect(await screen.findByRole("heading", { name: "Đăng nhập quản trị" })).toBeInTheDocument();
});

test("deep admin path still renders admin", async () => {
  installFakeAdminApi({ "GET /auth/me": () => reply(401, { detail: "Chưa đăng nhập" }) });
  renderApp("/admin/don-hang");
  expect(await screen.findByRole("heading", { name: "Đăng nhập quản trị" })).toBeInTheDocument();
});
