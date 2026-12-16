import { render, screen, within } from "@testing-library/react";
import { compactVnd } from "../format";
import BarChart from "./BarChart";

test("shortens money for the column captions", () => {
  expect([0, 850_000, 9_200_000, 186_400_000, 1_200_000_000].map(compactVnd)).toEqual([
    "0", "850k", "9,2tr", "186,4tr", "1,2 tỷ",
  ]);
});

test("names every column with its full value", () => {
  render(<BarChart label="Doanh thu" data={[{ label: "13/12", value: 550000 }, { label: "14/12", value: 1100000 }]} />);
  const items = within(screen.getByRole("list", { name: "Doanh thu" })).getAllByRole("listitem");
  expect(items.map((li) => li.getAttribute("title"))).toEqual(["13/12: 550.000đ", "14/12: 1.100.000đ"]);
  expect(items[0].querySelector<HTMLElement>("[data-bar]")!.style.height).toBe("50%");
});

test("an all-zero series draws flat columns", () => {
  render(<BarChart label="Doanh thu" data={[{ label: "13/12", value: 0 }]} />);
  expect(screen.getByRole("listitem").querySelector<HTMLElement>("[data-bar]")!.style.height).toBe("0%");
});
