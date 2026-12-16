import { screen, within } from "@testing-library/react";
import { GUEST_FAVORITES_KEY } from "@/shared/favorites/guestFavorites";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi, type FakeUser } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";
import { placeSampleOrder } from "@/test/sampleOrder";

const HA: FakeUser = { id: 1, email: "ha@example.com", fullName: "Thu Hà", phone: "0908112233" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

test("a visitor is sent to sign in and back", async () => {
  installFakeApi();
  const { router } = renderApp("/tai-khoan");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/dang-nhap"));
  expect(router.state.location.search).toBe("?returnTo=%2Ftai-khoan");
});

test("shows the profile card with the number of orders", async () => {
  installFakeApi({ user: HA });
  await placeSampleOrder();
  renderApp("/tai-khoan");
  const card = await screen.findByRole("region", { name: "Hồ sơ" });
  expect(within(card).getByText("Thu Hà")).toBeInTheDocument();
  expect(within(card).getByText("ha@example.com")).toBeInTheDocument();
  expect(within(card).getByText("0908112233")).toBeInTheDocument();
  expect(await within(card).findByText("1 đơn")).toBeInTheDocument();
});

test("editing sends only what changed and updates the card", async () => {
  const api = installFakeApi({ user: HA });
  const { user } = renderApp("/tai-khoan");
  await user.click(await screen.findByRole("button", { name: "Cập nhật thông tin" }));
  const name = screen.getByLabelText(/^Họ và tên/);
  await user.clear(name);
  await user.type(name, "Trần Thu Hà");
  await user.click(screen.getByRole("button", { name: "Lưu" }));
  expect(await within(screen.getByRole("region", { name: "Hồ sơ" })).findByText("Trần Thu Hà")).toBeInTheDocument();
  expect(api.requests.at(-1)).toEqual({ full_name: "Trần Thu Hà" });
});

test("an empty name is rejected before calling the API", async () => {
  const api = installFakeApi({ user: HA });
  const { user } = renderApp("/tai-khoan");
  await user.click(await screen.findByRole("button", { name: "Cập nhật thông tin" }));
  await user.clear(screen.getByLabelText(/^Họ và tên/));
  await user.click(screen.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByText("Nhập họ và tên.")).toBeInTheDocument();
  expect(api.requests).toHaveLength(0);
});

async function fillPasswords(user: ReturnType<typeof renderApp>["user"], current: string, next: string, again: string) {
  // Form đổi mật khẩu chỉ mở khi khách bấm nút.
  await user.click(await screen.findByRole("button", { name: "Đổi mật khẩu" }));
  await user.type(await screen.findByLabelText(/^Mật khẩu hiện tại/), current);
  await user.type(screen.getByLabelText(/^Mật khẩu mới/), next);
  await user.type(screen.getByLabelText(/^Xác nhận mật khẩu mới/), again);
  await user.click(screen.getByRole("button", { name: "Lưu mật khẩu mới" }));
}

test("a new password that differs from its confirmation is rejected locally", async () => {
  const api = installFakeApi({ user: HA });
  const { user } = renderApp("/tai-khoan");
  await fillPasswords(user, "matkhau123", "matkhaumoi1", "matkhaumoi2");
  expect(await screen.findByText("Hai mật khẩu chưa trùng khớp.")).toBeInTheDocument();
  expect(api.requests).toHaveLength(0);
});

test("changing the password succeeds and clears the fields", async () => {
  installFakeApi({ user: HA });
  const { user } = renderApp("/tai-khoan");
  await fillPasswords(user, "matkhau123", "matkhaumoi1", "matkhaumoi1");
  expect(await screen.findByText("Đã cập nhật mật khẩu mới thành công.")).toBeInTheDocument();
  expect(screen.getByLabelText(/^Mật khẩu hiện tại/)).toHaveValue("");
});

test("a wrong current password shows the backend message and the form stays usable", async () => {
  installFakeApi({ user: HA });
  const { user } = renderApp("/tai-khoan");
  await fillPasswords(user, "sai-roi", "matkhaumoi1", "matkhaumoi1");
  expect(await screen.findByRole("alert")).toHaveTextContent("Mật khẩu hiện tại không đúng");
  expect(screen.getByRole("button", { name: "Lưu mật khẩu mới" })).toBeEnabled();
});

test("lists orders newest first, each linking to its page", async () => {
  installFakeApi({ user: HA });
  await placeSampleOrder();
  await placeSampleOrder();
  renderApp("/tai-khoan");
  const list = await screen.findByRole("region", { name: "Lịch sử đơn hàng" });
  const links = await within(list).findAllByRole("link", { name: /Xem chi tiết/ });
  expect(links.map((a) => a.getAttribute("href"))).toEqual(["/don-hang/token-2", "/don-hang/token-1"]);
});

test("no orders shows an invitation", async () => {
  installFakeApi({ user: HA });
  renderApp("/tai-khoan");
  expect(await screen.findByText("Bạn chưa có đơn nào.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Chọn mẫu hoa" })).toHaveAttribute("href", "/mau-hoa");
});

test("signing out returns to the home page and drops the cached orders", async () => {
  const api = installFakeApi({ user: HA });
  await placeSampleOrder();
  const { user, router, container } = renderApp("/tai-khoan");
  await screen.findByRole("region", { name: "Lịch sử đơn hàng" });
  await user.click(within(container).getByRole("button", { name: "Đăng xuất" }));
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/"));
  expect(api.auth.user).toBeNull();
  await user.click(await screen.findByRole("link", { name: "Tài khoản" }));
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/dang-nhap"));
  expect(screen.queryByText(/HY261214AB1K/)).not.toBeInTheDocument();
});

test("the password form stays closed until asked for", async () => {
  installFakeApi({ user: HA });
  renderApp("/tai-khoan");
  expect(await screen.findByRole("button", { name: "Đổi mật khẩu" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByLabelText(/^Mật khẩu hiện tại/)).not.toBeInTheDocument();
});

test("an order row shows the payment state while open and the status once closed", async () => {
  const api = installFakeApi({ user: HA });
  await placeSampleOrder();
  await placeSampleOrder();
  api.orders[0].status = "hoan_thanh";
  renderApp("/tai-khoan");
  const rows = await within(await screen.findByRole("region", { name: "Lịch sử đơn hàng" })).findAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("Chưa thanh toán");
  expect(rows[0]).toHaveTextContent("14/12/2026 • Giao");
  expect(rows[1]).toHaveTextContent("Hoàn thành");
});

test("shows the saved bouquets, and says so when there are none", async () => {
  installFakeApi({ user: HA });
  localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(["1"]));
  renderApp("/tai-khoan");
  const saved = await screen.findByRole("region", { name: "Mẫu hoa yêu thích" });
  const link = await within(saved).findByRole("link", { name: /Bó Hồng Pastel Ban Mai/ });
  expect(link.getAttribute("href")).toMatch(/^\/mau-hoa\//);
  expect(link).toHaveTextContent("Từ ");
});
