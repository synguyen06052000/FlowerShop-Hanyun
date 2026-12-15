import { screen } from "@testing-library/react";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

test("a visitor sees the sign-in link", async () => {
  installFakeApi();
  renderApp("/");
  const link = await screen.findByRole("link", { name: "Đăng nhập" });
  expect(link).toHaveAttribute("href", "/dang-nhap");
  expect(screen.queryByRole("button", { name: "Đăng xuất" })).not.toBeInTheDocument();
});

test("a signed-in customer sees their name and can sign out", async () => {
  const { auth } = installFakeApi({ user: { id: 1, email: "ha@example.com", fullName: "Thu Hà", phone: "0908112233" } });
  const { user } = renderApp("/");
  expect(await screen.findByText("Thu Hà")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Tài khoản" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
  expect(await screen.findByRole("link", { name: "Đăng nhập" })).toBeInTheDocument();
  expect(auth.user).toBeNull();
});
