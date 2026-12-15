import { screen } from "@testing-library/react";
import { normalizeOrderCode } from "@/shared/orders/api";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { renderApp } from "@/test/renderApp";
import { placeSampleOrder } from "@/test/sampleOrder";

test("normalizeOrderCode strips #, spaces and upper-cases", () =>
  expect(normalizeOrderCode(" #hy261214ab1k ")).toBe("HY261214AB1K"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

async function fill(user: ReturnType<typeof renderApp>["user"], code: string, contact: string) {
  await user.type(screen.getByLabelText(/Mã đơn hàng/), code);
  await user.type(screen.getByLabelText(/Số điện thoại hoặc Email/), contact);
  await user.click(screen.getByRole("button", { name: "Tra cứu đơn hàng" }));
}

test("a sloppy code and the phone find the order and open its page", async () => {
  const api = installFakeApi();
  await placeSampleOrder();
  const { user, router } = renderApp("/tra-cuu");
  await fill(user, " #hy261214ab1k ", "0908112233");
  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/don-hang/token-1"));
  expect(api.requests.at(-1)).toEqual({ code: "HY261214AB1K", contact: "0908112233" });
});

test("a wrong contact shows one generic message and does not navigate", async () => {
  installFakeApi();
  await placeSampleOrder();
  const { user, router } = renderApp("/tra-cuu");
  await fill(user, "HY261214AB1K", "0900000000");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Không tìm thấy đơn. Kiểm tra lại mã đơn và số điện thoại/email đặt hàng.",
  );
  expect(router.state.location.pathname).toBe("/tra-cuu");
});

test("empty fields are reported without calling the API", async () => {
  const api = installFakeApi();
  const { user } = renderApp("/tra-cuu");
  await user.click(screen.getByRole("button", { name: "Tra cứu đơn hàng" }));
  expect(await screen.findByText("Nhập mã đơn hàng.")).toBeInTheDocument();
  expect(screen.getByText("Nhập số điện thoại hoặc email đặt hàng.")).toBeInTheDocument();
  expect(api.requests).toHaveLength(0);
});

test("double clicking sends one request", async () => {
  const api = installFakeApi();
  await placeSampleOrder();
  // Server chậm: lần bấm thứ hai đến khi lần đầu còn đang chờ.
  const fast = globalThis.fetch;
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return fast(...args);
  });
  const { user } = renderApp("/tra-cuu");
  await user.type(screen.getByLabelText(/Mã đơn hàng/), "HY261214AB1K");
  await user.type(screen.getByLabelText(/Số điện thoại hoặc Email/), "0908112233");
  await user.dblClick(screen.getByRole("button", { name: "Tra cứu đơn hàng" }));
  await screen.findByRole("heading", { name: /HY261214AB1K/ }).catch(() => undefined);
  expect(api.requests.filter((r: any) => r.code)).toHaveLength(1);
});
