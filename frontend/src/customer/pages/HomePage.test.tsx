import { render, screen } from "@testing-library/react";
import HomePage from "./HomePage";

test("home renders shadcn button", () => {
  render(<HomePage />);
  expect(screen.getByRole("button", { name: "Xem hoa" })).toHaveAttribute("data-slot", "button");
});
