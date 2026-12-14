import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import QueryState from "@/customer/components/QueryState";
import CheckoutLayout from "@/customer/layout/CheckoutLayout";
import { SummaryRow } from "@/customer/layout/OrderSummary";
import NotFoundPage from "@/customer/pages/NotFoundPage";
import { btnOutline, btnPrimary, card } from "@/customer/styles";
import { formatVnd } from "@/shared/format";
import { getOrder, type Order } from "@/shared/orders/api";
import { SHOP } from "@/shared/shop/api";
import { shopTime } from "@/shared/time/shopTime";

const stamp = (at: string) => shopTime(at).format("HH:mm [ngày] DD/MM/YYYY");

export default function OrderSuccessPage() {
  const { maDon = "" } = useParams();
  const order = useQuery({ queryKey: ["order", maDon], queryFn: () => getOrder(maDon) });

  if (order.data === null) return <NotFoundPage />;

  return (
    <CheckoutLayout step={4} title="Chuyển khoản" subtitle="Bước cuối • Hoàn tất chuyển khoản">
      <QueryState query={order}>{(found) => found && <Success order={found} />}</QueryState>
    </CheckoutLayout>
  );
}

/** Số mili giây còn lại đến hạn, cập nhật mỗi giây và dừng ở 0. */
function useRemaining(deadline: string): number {
  const left = () => Math.max(0, shopTime(deadline).valueOf() - Date.now());
  const [remaining, setRemaining] = useState(left);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = left();
      setRemaining(next);
      if (next === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  return remaining;
}

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

function Success({ order }: { order: Order }) {
  const remaining = useRemaining(order.paymentDeadline);
  const expired = remaining === 0;
  const { delivery, orderer, totals } = order;
  const deposit = orderer.payMode === "deposit";
  const quantity = order.lines.reduce((sum, line) => sum + line.qty, 0);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex flex-col gap-2">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-success">
            <CircleCheck className="size-4" aria-hidden />
            Đã tiếp nhận đơn đặt hoa
          </span>
          <h1 className="font-heading text-2xl font-semibold">
            Mã đơn: <span className="font-mono">#{order.code}</span>
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Đặt lúc {stamp(order.placedAt)}. Tiệm sẽ xác nhận thủ công ngay khi nhận được chuyển khoản. Đơn chưa
            thanh toán sẽ tự động hủy sau <strong>2 giờ làm việc</strong>.
          </p>
        </div>
        {!expired && (
          <div className="flex flex-col items-center gap-1 rounded-lg border border-warning bg-card px-6 py-3">
            <span className="text-xs text-muted-foreground">Hạn thanh toán còn lại</span>
            <span role="timer" className="font-mono text-3xl font-semibold tabular-nums text-link">{clock(remaining)}</span>
            <span className="text-xs text-muted-foreground">Hết hạn lúc {stamp(order.paymentDeadline)}</span>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {expired ? (
          <section className={`${card} flex flex-col gap-3`}>
            <h2 className="text-base font-semibold text-destructive">Đơn đã hết hạn thanh toán</h2>
            <p className="text-sm text-muted-foreground">
              Hạn thanh toán là {stamp(order.paymentDeadline)}. Vui lòng đặt lại đơn mới hoặc liên hệ tiệm qua{" "}
              {SHOP.hotline}.
            </p>
            <Link to="/mau-hoa" className={btnPrimary}>Chọn mẫu hoa</Link>
          </section>
        ) : (
          <Transfer order={order} />
        )}

        <section className={`${card} flex flex-col gap-4 text-sm`}>
          <h2 className="border-b border-border pb-3 text-base font-semibold">Tóm tắt đơn hàng</h2>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between gap-3">
              <span>Người đặt</span>
              <span className="min-w-0 break-words text-right font-medium">{orderer.name}</span>
            </div>
            <SummaryRow label="Số lượng" value={`${quantity} bó hoa`} />
            <SummaryRow label="Tổng giá trị đơn" value={formatVnd(totals.total)} className="font-semibold" />
            {deposit && (
              <>
                <SummaryRow label="Cọc 30% cần chuyển" value={formatVnd(totals.deposit)} />
                <SummaryRow label="Còn lại trả khi nhận" value={formatVnd(totals.remaining)} />
              </>
            )}
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-muted p-3">
            <span className="font-medium">
              Giao hàng • {delivery.date.split("-").reverse().join("/")} ({delivery.time})
            </span>
            <span className="break-words text-muted-foreground">
              {delivery.name} ({delivery.phone}) • {delivery.address}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Link to={`/don-hang/${order.code}`} className={btnPrimary}>Xem chi tiết & theo dõi đơn</Link>
            <Link to="/" className={btnOutline}>Quay về trang chủ Hanyun</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function Transfer({ order }: { order: Order }) {
  const [copied, setCopied] = useState("");
  const { bank } = SHOP;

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
      label: order.orderer.payMode === "deposit" ? "Số tiền cần chuyển (Cọc 30%)" : "Số tiền cần chuyển (đủ 100%)",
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
      <p className="rounded-lg border border-destructive px-3 py-2 text-sm font-medium text-destructive">
        Dữ liệu mẫu — đừng chuyển tiền
      </p>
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
