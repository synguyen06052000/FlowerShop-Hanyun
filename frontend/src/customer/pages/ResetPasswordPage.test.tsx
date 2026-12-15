import { screen } from "@testing-library/react";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

async function fillAndSend(user: ReturnType<typeof renderApp>["user"], next: string, again: string) {
  await user.type(screen.getByLabelText(/^Mật khẩu mới/), next);
  await user.type(screen.getByLabelText(/^Nhập lại mật khẩu mới/), again);
  await user.click(screen.getByRole("button", { name: "Lưu mật khẩu mới" }));
}

test("a link without a token is reported as invalid", async () => {
  installFakeApi();
  renderApp("/dat-lai-mat-khau");
  expect(await screen.findByRole("heading", { name: "Liên kết không hợp lệ" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Xin liên kết mới/ })).toHaveAttribute("href", "/dang-nhap");
});

test("mismatched passwords are rejected without calling the API", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/dat-lai-mat-khau?token=good");
  await fillAndSend(user, "matkhaumoi1", "matkhaumoi2");
  expect(await screen.findByText("Hai mật khẩu chưa trùng khớp.")).toBeInTheDocument();
  expect(api.resets).toHaveLength(0);
});

test("a password under 8 characters is rejected", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/dat-lai-mat-khau?token=good");
  await fillAndSend(user, "ngan", "ngan");
  expect(await screen.findByText("Mật khẩu tối thiểu 8 ký tự.")).toBeInTheDocument();
  expect(api.resets).toHaveLength(0);
});

test("a good token sets the password and offers sign-in", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/dat-lai-mat-khau?token=good");
  await fillAndSend(user, "matkhaumoi1", "matkhaumoi1");
  expect(await screen.findByText(/Đã đặt mật khẩu mới thành công/)).toBeInTheDocument();
  expect(api.resets).toEqual([{ token: "good", new_password: "matkhaumoi1" }]);
  expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/dang-nhap");
});

test("an expired token shows the backend message and a link to ask again", async () => {
  installFakeApi();
  const { user } = renderApp("/dat-lai-mat-khau?token=old");
  await fillAndSend(user, "matkhaumoi1", "matkhaumoi1");
  expect(await screen.findByRole("alert")).toHaveTextContent("Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn");
  expect(screen.getByRole("link", { name: /Xin liên kết mới/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Lưu mật khẩu mới" })).toBeEnabled();
});
