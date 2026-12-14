import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import AdminApp from "./AdminApp";

test("only one copy of @ant-design/cssinjs is installed", () => {
  const nested = import.meta.glob("/node_modules/antd/node_modules/@ant-design/cssinjs/package.json");
  expect(Object.keys(nested)).toEqual([]);
});

test("antd component styles are injected into @layer antd", () => {
  render(
    <MemoryRouter>
      <AdminApp />
    </MemoryRouter>,
  );
  const styles = [...document.querySelectorAll("style")].map((s) => s.textContent ?? "");
  expect(styles.some((css) => css.startsWith("@layer antd"))).toBe(true);
});
