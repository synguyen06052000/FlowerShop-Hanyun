import { screen, waitFor, within } from "@testing-library/react";
import { ADMIN_USER, CUSTOMER_USER, installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";

const noOrders = { "GET /admin/orders": () => [] };

test("not signed in: any admin page goes to the sign-in page", async () => {
  installFakeAdminApi({ "GET /auth/me": () => reply(401, { detail: "Chưa đăng nhập" }) });
  renderAdmin("/admin/don-hang");
  expect(await screen.findByRole("heading", { name: "Đăng nhập quản trị" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Menu quản trị" })).not.toBeInTheDocument();
});

test("a wrong password shows the server's reason", async () => {
  installFakeAdminApi({
    "GET /auth/me": () => reply(401, { detail: "Chưa đăng nhập" }),
    "POST /auth/login": () => reply(401, { detail: "Email hoặc mật khẩu không đúng" }),
  });
  const { user } = renderAdmin("/admin/dang-nhap");
  await user.type(await screen.findByLabelText("Email"), "chu@tiem.vn");
  await user.type(screen.getByLabelText("Mật khẩu"), "sai-mat-khau");
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email hoặc mật khẩu không đúng");
});

test("an admin signs in and lands on the dashboard with the menu", async () => {
  let signedInNow = false;
  installFakeAdminApi({
    "GET /auth/me": () => (signedInNow ? ADMIN_USER : reply(401, { detail: "Chưa đăng nhập" })),
    "POST /auth/login": () => {
      signedInNow = true;
      return ADMIN_USER;
    },
    ...noOrders,
  });
  const { user } = renderAdmin("/admin/dang-nhap");
  await user.type(await screen.findByLabelText("Email"), "chu@tiem.vn");
  await user.type(screen.getByLabelText("Mật khẩu"), "mat-khau-dung");
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
  const menu = await screen.findByRole("navigation", { name: "Menu quản trị" });
  expect(within(menu).getByRole("link", { name: "Đơn hàng" })).toHaveAttribute("href", "/admin/don-hang");
  expect(within(menu).getByRole("link", { name: "Sản phẩm & Danh mục" })).toBeInTheDocument();
  expect(within(menu).getByRole("link", { name: "Cấu hình" })).toBeInTheDocument();
  expect(within(menu).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
});

test("a customer account is refused and never loads admin data", async () => {
  const api = installFakeAdminApi({ ...signedIn(CUSTOMER_USER), ...noOrders });
  renderAdmin("/admin/don-hang");
  expect(await screen.findByText("Không có quyền truy cập khu vực quản trị.")).toBeInTheDocument();
  expect(api.calls.some((call) => call.path.startsWith("/admin/"))).toBe(false);
});

test("signing out returns to the sign-in page", async () => {
  let out = false;
  const api = installFakeAdminApi({
    ...signedIn(),
    "GET /auth/me": () => (out ? reply(401, { detail: "Chưa đăng nhập" }) : ADMIN_USER),
    "POST /auth/logout": () => {
      out = true;
    },
    ...noOrders,
  });
  const { user } = renderAdmin("/admin/don-hang");
  await user.click(await screen.findByRole("button", { name: "Đăng xuất" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Đăng nhập quản trị" })).toBeInTheDocument());
  expect(api.last("POST", "/auth/logout")).toBeDefined();
});

test("unknown admin paths show a not-found message inside the layout", async () => {
  installFakeAdminApi({ ...signedIn(), ...noOrders });
  renderAdmin("/admin/khong-co");
  expect(await screen.findByText("Không tìm thấy trang quản trị.")).toBeInTheDocument();
});
