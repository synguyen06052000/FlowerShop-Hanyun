import { useState } from "react";
import Transfer from "@/customer/components/Transfer";
import { btnOutline, btnPrimary, card } from "@/customer/styles";
import { formatVnd } from "@/shared/format";
import type { Order } from "@/shared/orders/api";
import { statusLabel } from "@/shared/orders/status";
import { shopTime } from "@/shared/time/shopTime";

const stamp = (at: string) => shopTime(at).format("HH:mm DD/MM/YYYY");

type Props = {
  order: Order;
  onCancel: () => void;
  cancelling: boolean;
  cancelError: string | null;
};

export default function OrderDetail({ order, onCancel, cancelling, cancelError }: Props) {
  const [confirming, setConfirming] = useState(false);
  const { delivery, orderer, totals } = order;
  const awaitingPayment = order.status === "cho_xac_nhan" && shopTime(order.paymentDeadline).valueOf() > Date.now();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold">
            Đơn hàng <span className="font-mono">#{order.code}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Đặt lúc {stamp(order.placedAt)} • Người đặt: {orderer.name} ({orderer.phone}) • {orderer.email}
          </p>
        </div>
        <span data-status className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
          {statusLabel(order.status)}
        </span>
      </header>

      {awaitingPayment && <Transfer order={order} />}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="Sản phẩm" className={`${card} flex flex-col gap-3 text-sm`}>
          <h2 className="text-base font-semibold">Sản phẩm</h2>
          <ul className="flex flex-col gap-2">
            {order.lines.map((line, index) => (
              <li key={index} className="flex justify-between gap-3">
                <span>
                  {line.name} (Size {line.sizeName} × {line.qty})
                </span>
                <span className="shrink-0 tabular-nums">{formatVnd(line.price * line.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1 border-t border-border pt-3">
            <Row label="Tiền hoa" value={formatVnd(totals.flowers)} />
            <Row label="Phí giao hàng" value={formatVnd(totals.shipping)} />
            <Row label="Tổng cộng" value={formatVnd(totals.total)} strong />
            {order.payMode === "deposit" && (
              <>
                <Row label="Cọc 30%" value={formatVnd(totals.deposit)} />
                <Row label="Còn lại trả khi nhận" value={formatVnd(totals.remaining)} />
              </>
            )}
          </dl>
        </section>

        <div className="flex flex-col gap-6">
          <section aria-label="Thông tin giao hàng" className={`${card} flex flex-col gap-1 text-sm`}>
            <h2 className="text-base font-semibold">Thông tin giao hàng</h2>
            <span className="font-medium">
              {delivery.date.split("-").reverse().join("/")} ({delivery.time})
            </span>
            <span className="break-words text-muted-foreground">
              {delivery.name} ({delivery.phone}) • {delivery.address}
            </span>
            {delivery.card && <span className="break-words">Lời nhắn thiệp: {delivery.card}</span>}
          </section>

          <section aria-label="Tiến độ đơn hàng" className={`${card} flex flex-col gap-3 text-sm`}>
            <h2 className="text-base font-semibold">Tiến độ đơn hàng</h2>
            <ol className="flex flex-col gap-2">
              {order.timeline.map((entry, index) => (
                <li key={index} className="flex justify-between gap-3">
                  <span className="font-medium">{statusLabel(entry.status)}</span>
                  <span className="text-muted-foreground tabular-nums">{stamp(entry.at)}</span>
                </li>
              ))}
            </ol>
          </section>

          {order.canCancel && (
            <div className="flex flex-col gap-2">
              <button type="button" className={btnOutline} onClick={() => setConfirming(true)}>
                Hủy đơn
              </button>
            </div>
          )}
          {cancelError && (
            <p role="alert" className="text-sm text-destructive">
              {cancelError}
            </p>
          )}
        </div>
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
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
