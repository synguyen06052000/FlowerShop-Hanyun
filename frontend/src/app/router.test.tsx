import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "./router";

// Nạp sẵn: lần import Ant Design đầu tiên trong jsdom mất vài giây, lâu hơn timeout của findBy.
beforeAll(async () => {
  await import("@/admin/AdminApp");
}, 60_000);

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

test("customer home at /", async () => {
  renderAt("/");
  expect(await screen.findByRole("heading", { name: "Flower Order Website" })).toBeInTheDocument();
});

test("admin at /admin", async () => {
  renderAt("/admin");
  expect(await screen.findByRole("heading", { name: "Quản trị" })).toBeInTheDocument();
});

test("deep admin path still renders admin", async () => {
  renderAt("/admin/orders");
  expect(await screen.findByRole("heading", { name: "Quản trị" })).toBeInTheDocument();
});
