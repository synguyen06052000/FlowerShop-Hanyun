import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import AdminApp from "./AdminApp";

test("admin uses Vietnamese antd locale", async () => {
  render(
    <MemoryRouter>
      <AdminApp />
    </MemoryRouter>,
  );
  expect(await screen.findByPlaceholderText("Chọn thời điểm")).toBeInTheDocument();
});
