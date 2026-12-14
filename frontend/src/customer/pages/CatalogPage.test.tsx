import { act, screen } from "@testing-library/react";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

const cards = () => screen.queryAllByRole("heading", { level: 2 }).filter((h) => h.textContent?.startsWith("Bó "));
const ready = () => screen.findByText(/Hiển thị \d+ mẫu hoa/);

test("lists all 6 products", async () => {
  renderApp("/mau-hoa");
  expect(await screen.findByText("Hiển thị 6 mẫu hoa")).toBeInTheDocument();
  expect(cards()).toHaveLength(6);
});

test("searching by name filters and keeps the query in the address", async () => {
  const { user, router } = renderApp("/mau-hoa");
  await ready();
  await user.type(screen.getByRole("searchbox", { name: "Tìm theo tên bó hoa" }), "tulip");
  expect(cards()).toHaveLength(1);
  expect(screen.getByRole("searchbox")).toHaveValue("tulip");
  expect(router.state.location.search).toBe("?q=tulip");
});

test("category in the address is applied", async () => {
  renderApp("/mau-hoa?danh-muc=cao-cap");
  expect(await screen.findByText("Hiển thị 2 mẫu hoa")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Cao cấp" })).toHaveAttribute("aria-pressed", "true");
});

test("no match shows the empty state and clearing restores everything", async () => {
  const { user, router } = renderApp("/mau-hoa");
  await ready();
  await user.selectOptions(screen.getByRole("combobox", { name: "Khoảng giá" }), "Trên 900.000đ");
  await user.click(await screen.findByRole("button", { name: "Tốt nghiệp" }));
  expect(screen.getByRole("heading", { name: "Không tìm thấy mẫu hoa phù hợp" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Xem tất cả mẫu hoa" }));
  expect(cards()).toHaveLength(6);
  expect(router.state.location.search).toBe("");
});

test("sorting changes the order", async () => {
  const { user } = renderApp("/mau-hoa");
  await ready();
  await user.selectOptions(screen.getByRole("combobox", { name: "Sắp xếp" }), "Giá giảm dần");
  expect(cards()[0]).toHaveTextContent("Bó Mẫu Đơn & Hồng Ecuador");
});

test("back restores the previous filter", async () => {
  const { user, router } = renderApp("/mau-hoa?danh-muc=cam-on");
  await ready();
  await user.click(await screen.findByRole("button", { name: "Cao cấp" }));
  await act(() => router.navigate(-1));
  expect(await screen.findByRole("button", { name: "Cảm ơn" })).toHaveAttribute("aria-pressed", "true");
});
