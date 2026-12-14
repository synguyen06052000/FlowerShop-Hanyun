import { screen, within } from "@testing-library/react";
import { getGuestFavorites } from "@/shared/favorites/guestFavorites";
import { renderApp } from "@/test/renderApp";

beforeEach(() => localStorage.clear());

const section = async (name: string) =>
  (await screen.findByRole("heading", { name })).closest("section") as HTMLElement;

test("hero invites to choose a bouquet", async () => {
  renderApp("/");
  expect(
    await screen.findByRole("heading", { name: "Hoa bó thủ công, gửi trọn tâm ý đúng giờ hẹn" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Chọn mẫu hoa đặt trước" })).toHaveAttribute("href", "/mau-hoa");
});

test("shows the 4 best sellers", async () => {
  renderApp("/");
  const best = await section("Được yêu thích nhất");
  const names = await within(best).findAllByRole("heading", { level: 3 });
  expect(names.map((h) => h.textContent)).toEqual([
    "Bó Hồng Pastel Ban Mai",
    "Bó Tulip Phấn Hà Lan",
    "Bó Cẩm Tú Cầu Sương Mai",
    "Bó Mẫu Đơn Nàng Thơ",
  ]);
  const first = within(best).getByRole("link", { name: /Bó Hồng Pastel Ban Mai/ });
  expect(first).toHaveAttribute("href", "/mau-hoa/hong-pastel-ban-mai");
  expect(first).toHaveTextContent("Từ 480.000đ");
  expect(await within(first).findByText("Sinh nhật • Kỷ niệm")).toBeInTheDocument();
});

test("featured categories count products and link to the filtered list", async () => {
  renderApp("/");
  const categories = await section("Danh mục nổi bật");
  const birthday = await within(categories).findByRole("link", { name: /Sinh nhật/ });
  expect(birthday).toHaveTextContent("3 mẫu hoa");
  expect(birthday).toHaveAttribute("href", "/mau-hoa?danh-muc=sinh-nhat");
  expect(within(categories).getAllByRole("link", { name: /\d+ mẫu hoa/ })).toHaveLength(4);
});

test("favorite is saved and still pressed after reload", async () => {
  const first = renderApp("/");
  const [heart] = await screen.findAllByRole("button", { name: "Lưu vào yêu thích" });
  await first.user.click(heart);
  expect(screen.getByRole("button", { name: "Bỏ yêu thích" })).toHaveAttribute("aria-pressed", "true");
  expect(getGuestFavorites()).toEqual(["hong-pastel-ban-mai"]);
  first.unmount();
  renderApp("/");
  expect(await screen.findByRole("button", { name: "Bỏ yêu thích" })).toBeInTheDocument();
});
