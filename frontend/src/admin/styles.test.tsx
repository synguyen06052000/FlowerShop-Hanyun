import { screen } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply } from "@/test/fakeAdminApi";

test("only one copy of @ant-design/cssinjs is installed", () => {
  const nested = import.meta.glob("/node_modules/antd/node_modules/@ant-design/cssinjs/package.json");
  expect(Object.keys(nested)).toEqual([]);
});

test("antd component styles are injected into @layer antd", async () => {
  installFakeAdminApi({ "GET /auth/me": () => reply(401, { detail: "Chưa đăng nhập" }) });
  renderAdmin("/admin/dang-nhap");
  await screen.findByRole("button", { name: "Đăng nhập" });
  const styles = [...document.querySelectorAll("style")].map((s) => s.textContent ?? "");
  expect(styles.some((css) => css.startsWith("@layer antd"))).toBe(true);
});
