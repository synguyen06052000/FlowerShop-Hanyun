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

// ---- Ghi thu/hoàn ----

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const posts = (api: { calls: { method: string; path: string; body: any }[] }) =>
  api.calls.filter((c) => c.method === "POST" && c.path.endsWith("/payments"));

function recorder(initial: ReturnType<typeof order>) {
  const state = { order: initial, ledger: ledger() as ReturnType<typeof ledger> };
  const routes: Routes = {
    "GET /admin/orders": () => [state.order],
    "GET /admin/orders/:id": () => state.order,
    "GET /admin/orders/:id/payments": () => state.ledger,
  };
  return { state, routes };
}

async function setAmount(user: ReturnType<typeof renderAdmin>["user"], drawer: HTMLElement, value: string) {
  const box = await within(drawer).findByLabelText("Số tiền");
  await user.clear(box);
  if (value) await user.type(box, value);
}

test("suggests the amount: the missing mandatory payment, then the rest, then the refund", async () => {
  const fresh = await openOrder([order()], { "GET /admin/orders/:id/payments": () => ledger() });
  expect(await within(fresh.drawer).findByLabelText("Số tiền")).toHaveValue("399000");
  fresh.unmount();

  const deposited = order({ status: "da_xac_nhan", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 931000, refund_due: 0, status: "da_dat_coc" } });
  const second = await openOrder([deposited], {
    "GET /admin/orders/:id/payments": () => ledger({ paid: 399000, outstanding: 931000, status: "da_dat_coc" }, [entry()]),
  });
  expect(await within(second.drawer).findByLabelText("Số tiền")).toHaveValue("931000");
  second.unmount();

  const cancelled = order({ status: "da_huy", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 0, refund_due: 399000, status: "da_dat_coc" } });
  const third = await openOrder([cancelled], {
    "GET /admin/orders/:id/payments": () => ledger({ paid: 399000, outstanding: 0, refund_due: 399000, status: "da_dat_coc" }, [entry()]),
  });
  expect(await within(third.drawer).findByLabelText("Số tiền")).toHaveValue("399000");
  expect(within(third.drawer).getByRole("radio", { name: "Hoàn" })).toBeChecked();
});

test("method defaults to cash once the order is out for delivery", async () => {
  const delivering = order({ status: "dang_giao" });
  const { drawer } = await openOrder([delivering], { "GET /admin/orders/:id/payments": () => ledger() });
  await within(drawer).findByLabelText("Số tiền");
  expect(within(drawer).getByRole("radio", { name: "Tiền mặt" })).toBeChecked();
});

test("method defaults to bank transfer for a new order", async () => {
  const { drawer } = await openOrder([order()], { "GET /admin/orders/:id/payments": () => ledger() });
  await within(drawer).findByLabelText("Số tiền");
  expect(within(drawer).getByRole("radio", { name: "Chuyển khoản" })).toBeChecked();
});

test("recording the deposit posts it, confirms the order and refreshes the list", async () => {
  const { state, routes } = recorder(order());
  routes["POST /admin/orders/:id/payments"] = () => {
    state.ledger = ledger({ paid: 399000, outstanding: 931000, status: "da_dat_coc" }, [entry({ note: "VCB 10:30" })]);
    state.order = order({ status: "da_xac_nhan", payment: { total: 1330000, paid: 399000, refunded: 0, outstanding: 931000, refund_due: 0, status: "da_dat_coc" } });
    return reply(201, state.ledger);
  };
  const { api, drawer, user } = await openOrder([order()], routes);
  await setAmount(user, drawer, "");
  await user.type(within(drawer).getByLabelText("Số tiền"), "399000");
  await user.type(within(drawer).getByLabelText("Ghi chú"), "VCB 10:30");
  const listCalls = api.calls.filter((c) => c.path === "/admin/orders").length;
  await user.click(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
  expect(await within(drawer).findByRole("button", { name: "Đã xác nhận", pressed: true })).toBeInTheDocument();
  const sent = posts(api)[0].body;
  expect(sent).toMatchObject({ kind: "thu", amount: 399000, method: "chuyen_khoan", note: "VCB 10:30" });
  expect(sent.request_id).toMatch(UUID);
  expect(api.calls.filter((c) => c.path === "/admin/orders").length).toBeGreaterThan(listCalls);
  expect(await within(drawer).findByText("VCB 10:30", { selector: "td" })).toBeInTheDocument();
});

test("double clicking the button records once", async () => {
  const { routes } = recorder(order());
  routes["POST /admin/orders/:id/payments"] = () => reply(201, ledger({ paid: 399000 }, [entry()]));
  const { api, drawer, user } = await openOrder([order()], routes);
  const fast = globalThis.fetch;
  vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return fast(...args);
  });
  await within(drawer).findByLabelText("Số tiền");
  await user.dblClick(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(posts(api)).toHaveLength(1);
});

test("retrying after a network failure reuses the request id; changing the amount makes a new one", async () => {
  const { routes } = recorder(order());
  routes["POST /admin/orders/:id/payments"] = () => reply(201, ledger({ paid: 399000 }, [entry()]));
  const { drawer, user } = await openOrder([order()], routes);
  const inner = globalThis.fetch;
  const ids: string[] = [];
  let failures = 2;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith("/payments") && init?.method === "POST") {
      ids.push(JSON.parse(String(init.body)).request_id);
      if (failures-- > 0) throw new TypeError("Failed to fetch");
    }
    return inner(input, init);
  });
  await within(drawer).findByLabelText("Số tiền");
  const send = () => user.click(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
  await send();
  expect(await within(drawer).findByText(/Không kết nối được máy chủ/)).toBeInTheDocument();
  await send();
  await vi.waitFor(() => expect(ids).toHaveLength(2));
  expect(ids[1]).toBe(ids[0]);
  await setAmount(user, drawer, "400000");
  await send();
  await vi.waitFor(() => expect(ids).toHaveLength(3));
  expect(ids[2]).not.toBe(ids[0]);
});

test("a refusal is shown word for word, keeps the amount and leaves the button usable", async () => {
  const { routes } = recorder(order());
  routes["POST /admin/orders/:id/payments"] = () => reply(409, { detail: "Số tiền thu vượt phần còn phải thu (100đ)." });
  const { drawer, user } = await openOrder([order()], routes);
  await setAmount(user, drawer, "999999");
  await user.click(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
  expect(await within(drawer).findByText("Số tiền thu vượt phần còn phải thu (100đ).")).toBeInTheDocument();
  expect(within(drawer).getByLabelText("Số tiền")).toHaveValue("999999");
  expect(within(drawer).getByRole("button", { name: "Ghi vào sổ" })).toBeEnabled();
});

test.each([["", "empty"], ["0", "zero"], ["-5", "negative"], ["1.5", "fraction"]])(
  "an amount of %s (%s) is rejected before calling the API",
  async (value) => {
    const { routes } = recorder(order());
    routes["POST /admin/orders/:id/payments"] = () => reply(201, ledger());
    const { api, drawer, user } = await openOrder([order()], routes);
    await setAmount(user, drawer, value);
    await user.click(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
    expect(await within(drawer).findByText("Nhập số tiền là số nguyên dương.")).toBeInTheDocument();
    expect(posts(api)).toHaveLength(0);
  },
);

test("after the refund is recorded the 'cần hoàn' warning goes away", async () => {
  const paid = { total: 1330000, paid: 399000, refunded: 0, outstanding: 0, refund_due: 399000, status: "da_dat_coc" };
  const cancelled = order({ status: "da_huy", payment: paid });
  const { state, routes } = recorder(cancelled);
  state.ledger = ledger(paid, [entry()]);
  routes["POST /admin/orders/:id/payments"] = () => {
    const done = { ...paid, refunded: 399000, refund_due: 0, status: "hoan_toan_bo" };
    state.ledger = ledger(done, [entry(), entry({ id: 2, kind: "hoan" })]);
    state.order = order({ status: "da_huy", payment: done });
    return reply(201, state.ledger);
  };
  const { api, drawer, user } = await openOrder([cancelled], routes);
  expect(await within(drawer).findByText(/cần hoàn 399\.000đ/)).toBeInTheDocument();
  await user.click(within(drawer).getByRole("button", { name: "Ghi vào sổ" }));
  await vi.waitFor(() => expect(within(drawer).queryByText(/Đơn đã hủy, cần hoàn/)).not.toBeInTheDocument());
  expect(posts(api)[0].body).toMatchObject({ kind: "hoan", amount: 399000 });
  expect(within(drawer).getByText("Đã hoàn tiền toàn bộ")).toBeInTheDocument();
});

test("cancelling a paid order refreshes the ledger so the refund warning appears", async () => {
  const paid = { total: 1330000, paid: 399000, refunded: 0, outstanding: 931000, refund_due: 0, status: "da_dat_coc" };
  const state = { cancelled: false };
  const live = order({ status: "da_xac_nhan", payment: paid });
  const { drawer, user } = await openOrder([live], {
    "GET /admin/orders/:id/payments": () =>
      state.cancelled
        ? ledger({ ...paid, outstanding: 0, refund_due: 399000 }, [entry()])
        : ledger({ ...paid }, [entry()]),
    "POST /admin/orders/:id/status": () => {
      state.cancelled = true;
      return order({ status: "da_huy", payment: { ...paid, outstanding: 0, refund_due: 399000 } });
    },
  });
  await within(drawer).findByText("Còn phải thu");
  expect(within(drawer).queryByText(/cần hoàn/)).not.toBeInTheDocument();
  await user.click(within(drawer).getByRole("button", { name: "Hủy đơn" }));
  await user.click(await screen.findByRole("button", { name: "Xác nhận hủy" }));
  expect(await within(drawer).findByText(/Đơn đã hủy, cần hoàn 399\.000đ/)).toBeInTheDocument();
});

test("each ledger line says who recorded it", async () => {
  const { drawer } = await openOrder([order()], {
    "GET /admin/orders/:id/payments": () =>
      ledger({ paid: 798000 }, [entry({ id: 1, actor_id: 1, note: "của tôi" }), entry({ id: 2, actor_id: 5, note: "của người khác" }), entry({ id: 3, actor_id: null, note: "không rõ" })]),
  });
  const section = await within(drawer).findByRole("region", { name: "Sổ thanh toán" });
  const row = (note: string) => within(section).getByText(note).closest("tr")!;
  expect(await within(section).findByRole("columnheader", { name: "Người ghi" })).toBeInTheDocument();
  expect(row("của tôi")).toHaveTextContent("Bạn");
  expect(row("của người khác")).toHaveTextContent("Quản trị viên #5");
  expect(row("không rõ")).toHaveTextContent("—");
});
