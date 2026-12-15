import { Copy } from "lucide-react";
import { useState } from "react";
import { card } from "@/customer/styles";
import { formatVnd } from "@/shared/format";
import type { Order } from "@/shared/orders/api";

/** Thông tin chuyển khoản của một đơn, có nút sao chép. */
export default function Transfer({ order }: { order: Order }) {
  const [copied, setCopied] = useState("");
  const { bank } = order;

  // Trình duyệt có thể không cho ghi clipboard (http, bị chặn): khách vẫn tự chép được.
  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied("");
    }
  }

  const rows = [
    { key: "bank", label: "Ngân hàng", value: bank.name },
    { key: "account", label: "Số tài khoản", value: bank.accountNumber, copy: bank.accountNumber.replace(/\s/g, ""), name: "số tài khoản" },
    { key: "holder", label: "Chủ tài khoản", value: bank.accountHolder },
    {
      key: "amount",
      label: order.payMode === "deposit" ? "Số tiền cần chuyển (Cọc 30%)" : "Số tiền cần chuyển (đủ 100%)",
      value: formatVnd(order.payNow),
      copy: String(order.payNow),
      name: "số tiền",
    },
    { key: "content", label: "Nội dung chuyển khoản (bắt buộc)", value: order.code, copy: order.code, name: "nội dung chuyển khoản" },
  ];

  return (
    <section aria-label="Thông tin chuyển khoản" className={`${card} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-base font-semibold">Thông tin chuyển khoản ngân hàng</h2>
        <span className="rounded-full bg-warning-container px-3 py-1 text-xs font-medium">Chờ thanh toán</span>
      </div>
      {rows.map((row) => (
        <div key={row.key} className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-muted-foreground">{row.label}</span>
            <span className={`break-words text-sm font-semibold ${row.copy ? "font-mono" : ""}`}>{row.value}</span>
          </div>
          {row.copy && (
            <button
              type="button"
              aria-label={`Sao chép ${row.name}`}
              onClick={() => void copy(row.key, row.copy)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              <Copy className="size-4" aria-hidden />
              <span aria-live="polite">{copied === row.key ? "Đã sao chép" : "Sao chép"}</span>
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
