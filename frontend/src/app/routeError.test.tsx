import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "./router";

function Boom(): never {
  throw new Error("chunk tải lỗi");
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

test.each([
  ["khách", "/", 0],
  ["quản trị", "/admin", 1],
])("lỗi ở trang %s hiện màn báo lỗi tiếng Việt", async (_name, path, index) => {
  const broken = { path: routes[index].path, errorElement: routes[index].errorElement, element: <Boom /> };
  render(<RouterProvider router={createMemoryRouter([broken], { initialEntries: [path] })} />);
  expect(await screen.findByRole("heading", { name: "Có lỗi xảy ra" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Tải lại" })).toBeInTheDocument();
});
