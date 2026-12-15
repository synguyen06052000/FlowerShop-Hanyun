import { getLedger, recordPayment } from "./payments";

afterEach(() => vi.unstubAllGlobals());

const SUMMARY = { total: 680000, paid: 204000, refunded: 0, outstanding: 476000, refund_due: 0, status: "da_dat_coc" };

test("getLedger maps the summary and entries to camelCase", async () => {
  vi.stubGlobal("fetch", async () =>
    new Response(JSON.stringify({
      summary: SUMMARY,
      entries: [{ id: 3, kind: "thu", amount: 204000, method: "chuyen_khoan", recorded_at: "2099-02-10T10:05:00+07:00", actor_id: 1, note: "VCB" }],
    })),
  );
  const ledger = await getLedger(7);
  expect(ledger.summary).toEqual({ total: 680000, paid: 204000, refunded: 0, outstanding: 476000, refundDue: 0, status: "da_dat_coc" });
  expect(ledger.entries).toEqual([
    { id: 3, kind: "thu", amount: 204000, method: "chuyen_khoan", recordedAt: "2099-02-10T10:05:00+07:00", actorId: 1, note: "VCB" },
  ]);
});

test("recordPayment posts snake_case keys to the order's ledger", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ summary: SUMMARY, entries: [] }), { status: 201 });
  });
  await recordPayment(7, { requestId: "r-1", kind: "thu", amount: 204000, method: "tien_mat", note: "n" });
  expect(calls[0].url).toMatch(/\/admin\/orders\/7\/payments$/);
  expect(calls[0].init.method).toBe("POST");
  expect(JSON.parse(String(calls[0].init.body))).toEqual({
    request_id: "r-1", kind: "thu", amount: 204000, method: "tien_mat", note: "n",
  });
});
