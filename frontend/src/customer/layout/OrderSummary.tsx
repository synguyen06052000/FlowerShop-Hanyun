import type { ReactNode } from "react";
import { cartCount, type CartLine } from "@/shared/cart/cart";
import { orderTotals } from "@/shared/checkout/pricing";
import { formatVnd } from "@/shared/format";

type Props = { lines: CartLine[]; shippingFee: number; extra?: ReactNode; children?: ReactNode };

export function SummaryRow({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={`flex justify-between gap-3 ${className ?? ""}`}>
      <span>{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}

export default function OrderSummary({ lines, shippingFee, extra, children }: Props) {
  const totals = orderTotals(lines, shippingFee);
  return (
    <section aria-label="Tóm tắt đơn" className="flex flex-col gap-4 rounded-xl border border-border bg-muted p-4 lg:sticky lg:top-4 lg:p-6">
      <h2 className="text-base font-semibold">Tóm tắt đơn</h2>
      <div className="flex flex-col gap-2 text-sm">
        <SummaryRow label={`Tiền hoa (${cartCount(lines)} bó hoa)`} value={formatVnd(totals.flowers)} />
        <SummaryRow label="Phí giao hàng" value={formatVnd(totals.shipping)} />
        <SummaryRow label="Tổng cộng" value={formatVnd(totals.total)} className="border-t border-border pt-2 text-base font-semibold" />
        {extra}
      </div>
      {children}
    </section>
  );
}
