import { screen, within } from "@testing-library/react";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";
import { placeSampleOrder } from "@/test/sampleOrder";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

test("shows the order, its lines, totals and timeline", async () => {
  installFakeApi();
  await placeSampleOrder();
  renderApp("/don-hang/token-1");
  expect(await screen.findByRole("heading", { name: /#HY261214AB1K/ })).toBeInTheDocument();
  expect(screen.getByText("Chờ xác nhận", { selector: "[data-status]" })).toBeInTheDocument();
  expect(screen.getByText(/Thu Hà/)).toBeInTheDocument();
  const lines = screen.getByRole("region", { name: "Sản phẩm" });
  expect(within(lines).getAllByRole("listitem")).toHaveLength(3);
  expect(within(lines).queryByText(/Size Size/)).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Tiến độ đơn hàng" })).getByText("Chờ xác nhận")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Quay lại tra cứu/ })).toHaveAttribute("href", "/tra-cuu");
});

test("an unpaid order shows bank transfer details", async () => {
  installFakeApi();
  await placeSampleOrder();
  renderApp("/don-hang/token-1");
  const transfer = await screen.findByRole("region", { name: "Thông tin chuyển khoản" });
  expect(within(transfer).getByText("HY261214AB1K")).toBeInTheDocument();
});

test("a cancelled order has no transfer block and no cancel button", async () => {
  const api = installFakeApi();
  await placeSampleOrder();
  api.orders[0].status = "da_huy";
  api.orders[0].can_cancel = false;
  renderApp("/don-hang/token-1");
  expect(await screen.findByText("Đã hủy", { selector: "[data-status]" })).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Thông tin chuyển khoản" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Hủy đơn" })).not.toBeInTheDocument();
});

test("an unknown token shows the not-found page with a way to look up", async () => {
  installFakeApi();
  renderApp("/don-hang/nope");
  expect(await screen.findByRole("heading", { name: "Không tìm thấy đơn hàng" })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Tra cứu đơn" }).some((a) => a.className.includes("bg-primary"))).toBe(true);
});

test("keeping the order closes the dialog without calling the API", async () => {
  const api = installFakeApi();
  await placeSampleOrder();
  const { user } = renderApp("/don-hang/token-1");
  await user.click(await screen.findByRole("button", { name: "Hủy đơn" }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Giữ đơn" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.cancels).toHaveLength(0);
});

test("confirming cancels once even when double clicked, then shows Đã hủy", async () => {
  const api = installFakeApi();
  await placeSampleOrder();
  const { user } = renderApp("/don-hang/token-1");
  await user.click(await screen.findByRole("button", { name: "Hủy đơn" }));
  await user.dblClick(within(screen.getByRole("dialog")).getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByText("Đã hủy", { selector: "[data-status]" })).toBeInTheDocument();
  expect(api.cancels).toEqual(["token-1"]);
  expect(screen.queryByRole("button", { name: "Hủy đơn" })).not.toBeInTheDocument();
});

test("a too-late cancel shows the server message and removes the button", async () => {
  const late = "Đã quá hạn hủy đơn (trước giờ giao ít nhất 24 giờ).";
  installFakeApi({ cancelRejects: late });
  await placeSampleOrder();
  const { user } = renderApp("/don-hang/token-1");
  await user.click(await screen.findByRole("button", { name: "Hủy đơn" }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(late);
  await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Hủy đơn" })).not.toBeInTheDocument());
});
