import { screen, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";
import { entry, ledger, order } from "./orderFixture";

type Routes = Parameters<typeof installFakeAdminApi>[0];

async function openOrder(orders = [order()], routes: Routes = {}) {
  const api = installFakeAdminApi({ ...signedIn(), "GET /admin/orders": () => orders, "GET /admin/orders/:id": () => orders[0], ...routes });
  const view = renderAdmin("/admin/don-hang");
  await view.user.click(await screen.findByRole("button", { name: orders[0].code as string }));
  const drawer = await screen.findByRole("dialog");
  return { api, drawer, ...view };
}

const money = (section: HTMLElement, label: string) => within(section).getByText(label).closest("tr, .ant-descriptions-row, div")!;

test("shows the four numbers and the payment status", async () => {
  const { drawer } = await openOrder([order()], {
    "GET /admin/orders/:id/payments": () =>
      ledger({ paid: 399000, outstanding: 931000, status: "da_dat_coc" }, [entry()]),
  });
  const section = await within(drawer).findByRole("region", { name: "Sổ thanh toán" });
  expect(await within(section).findByText("Đã đặt cọc")).toBeInTheDocument();
  expect(money(section, "Tổng").textContent).toContain("1.330.000đ");
  expect(money(section, "Đã thu").textContent).toContain("399.000đ");
  expect(money(section, "Đã hoàn").textContent).toContain("0đ");
  expect(money(section, "Còn phải thu").textContent).toContain("931.000đ");
});

test("lists each ledger line with kind, amount, method and note", async () => {
  const { drawer } = await openOrder([order()], {
    "GET /admin/orders/:id/payments": () =>
      ledger({ paid: 1330000, outstanding: 0, status: "da_thanh_toan_du" }, [
        entry({ id: 1, amount: 399000, note: "VCB" }),
        entry({ id: 2, amount: 931000, method: "tien_mat", note: "Thu khi giao" }),
      ]),
  });
  const section = await within(drawer).findByRole("region", { name: "Sổ thanh toán" });
  const rows = await within(section).findAllByRole("row");
  const text = rows.map((r) => r.textContent);
  expect(text.some((t) => t!.includes("Thu") && t!.includes("399.000đ") && t!.includes("Chuyển khoản") && t!.includes("VCB"))).toBe(true);
  expect(text.some((t) => t!.includes("931.000đ") && t!.includes("Tiền mặt") && t!.includes("Thu khi giao"))).toBe(true);
});

test("an empty ledger says so", async () => {
  const { drawer } = await openOrder([order()], { "GET /admin/orders/:id/payments": () => ledger() });
  expect(await within(drawer).findByText("Chưa có khoản nào")).toBeInTheDocument();
});

test("a cancelled order that was paid shows the refund warning", async () => {
  const cancelled = order({ status: "da_huy", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 0, refund_due: 399000, status: "da_dat_coc" } });
  const { drawer } = await openOrder([cancelled], {
    "GET /admin/orders/:id/payments": () => ledger({ paid: 399000, outstanding: 0, refund_due: 399000, status: "da_dat_coc" }, [entry()]),
  });
  expect(await within(drawer).findByText(/Đơn đã hủy, cần hoàn 399\.000đ cho khách/)).toBeInTheDocument();
});

test("a ledger that fails to load shows an error with retry, and the rest of the drawer still works", async () => {
  let attempts = 0;
  const { drawer, user } = await openOrder([order()], {
    "GET /admin/orders/:id/payments": () => {
      attempts += 1;
      return attempts === 1 ? reply(500, "boom") : ledger();
    },
  });
  expect(await within(drawer).findByText(/Máy chủ đang gặp lỗi/)).toBeInTheDocument();
  expect(within(drawer).getByText("42 Lý Tự Trọng")).toBeInTheDocument();
  await user.click(within(drawer).getByRole("button", { name: "Thử lại" }));
  expect(await within(drawer).findByText("Chưa có khoản nào")).toBeInTheDocument();
});
