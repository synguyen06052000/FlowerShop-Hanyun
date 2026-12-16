import { screen } from "@testing-library/react";
import { GUEST_FAVORITES_KEY } from "@/shared/favorites/guestFavorites";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

async function signIn(user: ReturnType<typeof renderApp>["user"], email: string, password: string) {
  await user.type(screen.getByLabelText(/^Email/), email);
  await user.type(screen.getByLabelText(/^Mật khẩu/), password);
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
}

test("signing in goes to the account page and pushes guest favorites to the server", async () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(["1", "2"]));
  const api = installFakeApi();
  const { user, router } = renderApp("/dang-nhap");
  await signIn(user, "ha@example.com", "matkhau123");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/tai-khoan"));
  expect(api.favoriteMerges).toEqual([["1", "2"]]);
  expect(JSON.parse(localStorage.getItem(GUEST_FAVORITES_KEY)!)).toEqual(["1", "2"]);
});

test("returns to a safe returnTo", async () => {
  installFakeApi();
  const { user, router } = renderApp("/dang-nhap?returnTo=%2Fmau-hoa");
  await signIn(user, "ha@example.com", "matkhau123");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/mau-hoa"));
});

test.each(["//evil.com", "https://evil.com"])("ignores returnTo=%s", async (bad) => {
  installFakeApi();
  const { user, router } = renderApp(`/dang-nhap?returnTo=${encodeURIComponent(bad)}`);
  await signIn(user, "ha@example.com", "matkhau123");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/tai-khoan"));
});

test("a wrong password shows the backend message and the button works again", async () => {
  installFakeApi();
  const { user } = renderApp("/dang-nhap");
  await signIn(user, "ha@example.com", "sai-mat-khau");
  expect(await screen.findByRole("alert")).toHaveTextContent("Email hoặc mật khẩu không đúng");
  expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeEnabled();
});

test("a favorites sync failure still signs the customer in and keeps the guest list", async () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(["3"]));
  installFakeApi({ failing: "/favorites" });
  const { user, router } = renderApp("/dang-nhap");
  await signIn(user, "ha@example.com", "matkhau123");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/tai-khoan"));
  expect(JSON.parse(localStorage.getItem(GUEST_FAVORITES_KEY)!)).toEqual(["3"]);
});

test("?loi=google shows a Google error", async () => {
  installFakeApi();
  renderApp("/dang-nhap?loi=google");
  expect(await screen.findByRole("alert")).toHaveTextContent(/Google/);
});

test("Google button goes to the backend with a filtered return path", async () => {
  installFakeApi();
  const location = { href: "" };
  vi.stubGlobal("location", location);
  const { user } = renderApp("/dang-nhap?returnTo=%2F%2Fevil.com");
  await user.click(screen.getByRole("button", { name: /Tiếp tục với Google/ }));
  expect(location.href).toBe("http://localhost:8000/auth/google/login?return_to=%2Ftai-khoan");
  vi.unstubAllGlobals();
});

async function openRegister(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(screen.getByRole("tab", { name: "Tạo tài khoản" }));
}

test("registering needs name, phone and an 8+ character password", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/dang-nhap");
  await openRegister(user);
  await user.type(screen.getByLabelText(/^Email/), "moi@example.com");
  await user.type(screen.getByLabelText(/^Mật khẩu/), "ngan");
  await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));
  expect(await screen.findByText("Nhập họ và tên.")).toBeInTheDocument();
  expect(screen.getByText("Nhập số điện thoại.")).toBeInTheDocument();
  expect(screen.getByText("Mật khẩu tối thiểu 8 ký tự.")).toBeInTheDocument();
  expect(api.requests).toHaveLength(0);
});

test("registering signs in and goes to the account page", async () => {
  const api = installFakeApi();
  const { user, router } = renderApp("/dang-nhap");
  await openRegister(user);
  await user.type(screen.getByLabelText(/^Họ và tên/), "Lan Anh");
  await user.type(screen.getByLabelText(/^Số điện thoại/), "0912345678");
  await user.type(screen.getByLabelText(/^Email/), "moi@example.com");
  await user.type(screen.getByLabelText(/^Mật khẩu/), "matkhau123");
  await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/tai-khoan"));
  expect(api.requests.at(-1)).toMatchObject({ full_name: "Lan Anh", phone: "0912345678", email: "moi@example.com" });
});

test("an email that already exists shows the backend message", async () => {
  installFakeApi();
  const { user } = renderApp("/dang-nhap");
  await openRegister(user);
  await user.type(screen.getByLabelText(/^Họ và tên/), "Lan Anh");
  await user.type(screen.getByLabelText(/^Số điện thoại/), "0912345678");
  await user.type(screen.getByLabelText(/^Email/), "ha@example.com");
  await user.type(screen.getByLabelText(/^Mật khẩu/), "matkhau123");
  await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email đã được đăng ký");
  expect(screen.getByRole("button", { name: "Đăng ký tài khoản" })).toBeEnabled();
});

test("forgot password always says the link was sent", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/dang-nhap");
  await user.click(screen.getByRole("tab", { name: "Quên mật khẩu" }));
  await user.type(screen.getByLabelText(/^Email/), "ai-do@example.com");
  await user.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại mật khẩu" }));
  expect(await screen.findByText(/Nếu email này đã đăng ký, liên kết đặt lại mật khẩu đã được gửi/)).toBeInTheDocument();
  expect(api.resets).toEqual([{ email: "ai-do@example.com" }]);
});

test("the sign-in card welcomes back and links out, and the password can be shown", async () => {
  installFakeApi();
  const { user } = renderApp("/dang-nhap");
  expect(await screen.findByRole("heading", { name: "Chào mừng trở lại" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Quay lại trang chủ Hanyun/ })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Tra cứu đơn không cần đăng nhập" })).toHaveAttribute("href", "/tra-cuu");
  expect(screen.getByRole("link", { name: "Quản trị (/admin)" })).toHaveAttribute("href", "/admin/dang-nhap");
  const password = screen.getByLabelText(/^Mật khẩu/);
  expect(password).toHaveAttribute("type", "password");
  await user.click(screen.getByRole("button", { name: "Hiện mật khẩu" }));
  expect(password).toHaveAttribute("type", "text");
  await user.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }));
  expect(password).toHaveAttribute("type", "password");
});
