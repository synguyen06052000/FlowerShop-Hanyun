import { Check, CheckCheck, Flower2, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import Transfer from "@/customer/components/Transfer";
import { btnOutline, btnPrimary, card } from "@/customer/styles";
import { formatVnd } from "@/shared/format";
import type { Order } from "@/shared/orders/api";
import { PAYMENT_LABEL, PROGRESS, statusLabel } from "@/shared/orders/status";
import { shopTime } from "@/shared/time/shopTime";

const stamp = (at: string) => shopTime(at).format("HH:mm DD/MM/YYYY");
const ICONS: LucideIcon[] = [Check, ShieldCheck, Flower2, Truck, CheckCheck];

type Props = {
  order: Order;
  onCancel: () => void;
  cancelling: boolean;
  cancelError: string | null;
};

/** Đơn đang chạy hiện đủ năm bước; đơn đã hủy chỉ hiện các mốc đã qua. */
function Progress({ order }: { order: Order }) {
  const reached = new Map(order.timeline.map((entry) => [entry.status, entry.at]));
  const steps = order.status === "da_huy" ? order.timeline.map((entry) => entry.status) : PROGRESS;
  const current = steps.indexOf(order.status);

  return (
    <section aria-label="Tiến độ đơn hàng">
      <ol className="flex flex-wrap gap-y-4">
        {steps.map((status, index) => {
          const Icon = ICONS[index] ?? Check;
          const done = index < current;
          const at = reached.get(status);
          return (
            <li
              key={status}
              aria-current={index === current ? "step" : undefined}
              className="flex min-w-24 flex-1 flex-col items-center gap-1 text-center text-xs"
            >
              <span
                aria-hidden
                className={`grid size-8 place-items-center rounded-full ${done ? "bg-success text-white" : index === current ? "bg-primary text-link" : "bg-muted text-muted-foreground"}`}
              >
                {done ? <Check className="size-4" /> : <Icon className="size-4" />}
              </span>
              <span className={index === current ? "font-semibold text-link" : ""}>{statusLabel(status)}</span>
              {at && <span className="font-mono text-muted-foreground">{shopTime(at).format("DD/MM HH:mm")}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Money({ order }: { order: Order }) {
  const { payment, totals } = order;
  return (
    <section aria-label="Chi tiết thanh toán" className={`${card} flex flex-col gap-3 text-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-base font-semibold">Chi tiết thanh toán</h2>
        <span className="rounded-full bg-warning-container px-3 py-1 text-xs font-medium">
          {PAYMENT_LABEL[payment.status] ?? payment.status}
        </span>
      </div>
      <dl className="flex flex-col gap-2">
        <Row label="Tổng đơn hàng" value={formatVnd(totals.total)} />
        {order.payMode === "deposit" && <Row label="Cọc 30%" value={formatVnd(totals.deposit)} />}
        <Row label="Đã thu" value={formatVnd(payment.paid)} />
        <Row label="Đã hoàn tiền" value={formatVnd(payment.refunded)} />
        <div className="border-t border-border pt-2 text-base text-link">
          {payment.refundDue > 0 ? (
            <Row label="Tiệm sẽ hoàn lại" value={formatVnd(payment.refundDue)} strong />
          ) : (
            <Row label="Còn phải thu khi nhận" value={formatVnd(payment.outstanding)} strong />
          )}
        </div>
      </dl>
    </section>
  );
}

export default function OrderDetail({ order, onCancel, cancelling, cancelError }: Props) {
  const [confirming, setConfirming] = useState(false);
  const { delivery, orderer, totals } = order;
  const awaitingPayment = order.status === "cho_xac_nhan" && shopTime(order.paymentDeadline).valueOf() > Date.now();
  const count = order.lines.reduce((sum, line) => sum + line.qty, 0);
  const cancelBefore = shopTime(`${delivery.date}T${delivery.time}`).subtract(24, "hour");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-3xl font-semibold">
              Đơn hàng <span className="font-mono text-link">#{order.code}</span>
            </h1>
            <span data-status className="rounded-full bg-tertiary-container px-3 py-1 text-xs font-medium text-on-tertiary-container">
              {statusLabel(order.status)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Đặt lúc {stamp(order.placedAt)} • Người đặt: {orderer.name} ({orderer.phone}) • {orderer.email}
          </p>
        </div>
        <Link to="/tra-cuu" className={btnOutline}>
          ← Quay lại tra cứu
        </Link>
      </header>

      {awaitingPayment && <Transfer order={order} />}

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-label="Thông tin giao hàng" className={`${card} flex flex-col gap-4 text-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-base font-semibold">
              Thông tin giao hàng • {delivery.date.split("-").reverse().join("/")} ({delivery.time})
            </h2>
            <span className="text-xs text-muted-foreground">{count} bó hoa</span>
          </div>

          <Progress order={order} />

          <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
            <section aria-label="Sản phẩm">
              <ul className="flex flex-col gap-2">
                {order.lines.map((line, index) => (
                  <li key={index} className="flex justify-between gap-3">
                    <span>
                      {line.name} ({line.sizeName} × {line.qty})
                    </span>
                    <span className="shrink-0 font-mono">{formatVnd(line.price * line.qty)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <div className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>Phí giao hàng</span>
              <span className="font-mono">{formatVnd(totals.shipping)}</span>
            </div>
            <div className="flex flex-col gap-0.5 border-t border-border pt-2 text-xs">
              <span className="break-words">
                Người nhận: <b>{delivery.name}</b> ({delivery.phone}) • {delivery.address}
              </span>
              {delivery.card && <span className="break-words italic">Thiệp: “{delivery.card}”</span>}
            </div>
          </div>

          {order.canCancel && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-success">Có thể hủy đơn trước {cancelBefore.format("DD/MM [lúc] HH:mm")}</span>
              <button type="button" className={`${btnOutline} border-destructive text-destructive`} onClick={() => setConfirming(true)}>
                Hủy đơn
              </button>
            </div>
          )}
          {cancelError && (
            <p role="alert" className="text-sm text-destructive">
              {cancelError}
            </p>
          )}
        </section>

        <Money order={order} />
      </div>

      {confirming && order.canCancel && (
        <div role="dialog" aria-label="Xác nhận hủy đơn" className={`${card} flex max-w-md flex-col gap-3 border-destructive`}>
          <h2 className="text-base font-semibold">Hủy đơn #{order.code}?</h2>
          <p className="text-sm text-muted-foreground">Đơn đã hủy không khôi phục được. Bạn có chắc muốn hủy?</p>
          <div className="flex gap-2">
            <button type="button" className={btnOutline} onClick={() => setConfirming(false)}>
              Giữ đơn
            </button>
            <button
              type="button"
              disabled={cancelling}
              className={btnPrimary}
              onClick={() => {
                onCancel();
                setConfirming(false);
              }}
            >
              Xác nhận hủy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
