import { screen, within } from "@testing-library/react";
import { createOrder } from "@/shared/orders/api";
import { shopTime } from "@/shared/time/shopTime";
import { renderApp } from "@/test/renderApp";

const PATH = "/dat-hang/thanh-cong/HY26121401";
const setNow = (at: string) => vi.setSystemTime(shopTime(at).toDate());

async function place(at = "2026-12-14 14:05") {
  setNow(at);
  await createOrder({
    items: [
      { productId: "hong-pastel-ban-mai", sizeId: "vua", qty: 1 },
      { productId: "tulip-phan-ha-lan", sizeId: "nho", qty: 1 },
      { productId: "cam-tu-cau-suong-mai", sizeId: "lon", qty: 1 },
    ],
    delivery: { date: "2026-12-16", time: "09:00", name: "Minh Anh", phone: "0912345678", address: "42 Lý Tự Trọng", card: "" },
    orderer: { name: "Thu Hà", phone: "0908112233", email: "ha@example.com", note: "", payMode: "deposit" },
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

test("shows transfer details, the deadline and a countdown", async () => {
  await place();
  renderApp(PATH);
  expect(await screen.findByRole("heading", { name: /#HY26121401/ })).toBeInTheDocument();
  const transfer = screen.getByRole("region", { name: "Thông tin chuyển khoản" });
  expect(within(transfer).getByText("627.000đ")).toBeInTheDocument();
  expect(within(transfer).getByText("HY26121401")).toBeInTheDocument();
  expect(within(transfer).getByText("Dữ liệu mẫu — đừng chuyển tiền")).toBeInTheDocument();
  expect(screen.getByText("Hết hạn lúc 16:05 ngày 14/12/2026")).toBeInTheDocument();
  expect(screen.getByRole("timer")).toHaveTextContent("02:00:00");
  expect(screen.getByRole("link", { name: "Xem chi tiết & theo dõi đơn" })).toHaveAttribute("href", "/don-hang/HY26121401");

  setNow("2026-12-14 14:05:01");
  expect(await screen.findByText("01:59:59", undefined, { timeout: 3000 })).toBeInTheDocument();
});

test("copies the account number without spaces", async () => {
  await place();
  const { user } = renderApp(PATH);
  await user.click(await screen.findByRole("button", { name: "Sao chép số tài khoản" }));
  expect(await navigator.clipboard.readText()).toBe("000000000000");
  expect(screen.getByText("Đã sao chép")).toBeInTheDocument();
});

test("a missing clipboard does not crash the page", async () => {
  await place();
  const { user } = renderApp(PATH);
  const button = await screen.findByRole("button", { name: "Sao chép số tài khoản" });
  const spy = vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
  await user.click(button);
  expect(screen.queryByText("Đã sao chép")).not.toBeInTheDocument();
  expect(button).toBeInTheDocument();
  spy.mockRestore();
});

test("after the deadline the bank details are hidden", async () => {
  await place();
  setNow("2026-12-14 16:06");
  renderApp(PATH);
  expect(await screen.findByRole("heading", { name: "Đơn đã hết hạn thanh toán" })).toBeInTheDocument();
  expect(screen.queryByText("0000 0000 0000")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Sao chép/ })).not.toBeInTheDocument();
});

test("an evening order expires the next morning", async () => {
  await place("2026-12-14 20:30");
  renderApp(PATH);
  expect(await screen.findByText("Hết hạn lúc 08:30 ngày 15/12/2026")).toBeInTheDocument();
});

test("an unknown code shows not found", async () => {
  setNow("2026-12-14 14:05");
  renderApp("/dat-hang/thanh-cong/HY00000000");
  expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" })).toBeInTheDocument();
});
