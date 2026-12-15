import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router";
import Field from "@/customer/components/Field";
import QueryState from "@/customer/components/QueryState";
import CheckoutLayout from "@/customer/layout/CheckoutLayout";
import OrderSummary, { SummaryRow } from "@/customer/layout/OrderSummary";
import { btnOutline, btnPrimary, card, field } from "@/customer/styles";
import { cartCount, clearCart, resolveCart, useCart, type CartLine } from "@/shared/cart/cart";
import { getDailyLimits } from "@/shared/catalog/api";
import { useProducts } from "@/shared/catalog/queries";
import { draftStore, type DeliveryDraft, type OrdererDraft } from "@/shared/checkout/draft";
import { orderTotals } from "@/shared/checkout/pricing";
import { checkSchedule, deliverySchema, ordererSchema } from "@/shared/checkout/validation";
import { formatVnd } from "@/shared/format";
import { createOrder, newRequestId, OrderRejectedError } from "@/shared/orders/api";
import type { ShopConfig } from "@/shared/shop/api";
import { useFullDates, useShopConfig } from "@/shared/shop/queries";
import { shopTime } from "@/shared/time/shopTime";

const DELIVERY_PATH = "/dat-hang/giao-hang";
const EMPTY: OrdererDraft = { name: "", phone: "", email: "", note: "", payMode: "deposit" };

export default function PaymentPage() {
  const items = useCart();
  const products = useProducts();
  const fullDates = useFullDates();
  const config = useShopConfig();
  const count = products.data ? cartCount(resolveCart(items, products.data)) : 0;

  return (
    <CheckoutLayout
      step={3}
      title="Thanh toán"
      back={{ to: DELIVERY_PATH, label: "Quay lại giao hàng" }}
      subtitle={count ? `${count} bó hoa • Chuyển khoản ngân hàng` : undefined}
    >
      <QueryState query={products}>
        {(list) => (
          <QueryState query={config}>
            {(shop) => (
              <QueryState query={fullDates}>
                {(full) => <PaymentForm lines={resolveCart(items, list)} fullDates={full} shop={shop} />}
              </QueryState>
            )}
          </QueryState>
        )}
      </QueryState>
    </CheckoutLayout>
  );
}

type Props = { lines: CartLine[]; fullDates: string[]; shop: ShopConfig };

function PaymentForm({ lines, fullDates, shop }: Props) {
  const navigate = useNavigate();
  const draft = useSyncExternalStore(draftStore.subscribe, draftStore.get);
  const delivery = deliverySchema.safeParse(draft.delivery);
  // Đang đặt hoặc đã đặt xong: không đặt lần nữa, không để guard đẩy về bước trước.
  const placing = useRef(false);
  // Một mã cho cả trang: bấm lại hoặc gửi lại sau lỗi mạng thì server trả đơn cũ thay vì tạo thêm.
  const requestId = useRef(newRequestId());

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<OrdererDraft>({
    resolver: zodResolver(ordererSchema),
    defaultValues: { ...EMPTY, ...draftStore.get().orderer },
  });

  useEffect(() => {
    const subscription = watch((values) => {
      draftStore.set({ ...draftStore.get(), orderer: values });
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  const sendBack = (rejection: string) => {
    draftStore.set({ ...draftStore.get(), rejection });
    navigate(DELIVERY_PATH, { replace: true });
  };

  // Vào trang mà lịch giao đã hết hợp lệ thì về bước 2. Chỉ xét lúc vào; lúc đặt createOrder xét lại.
  useEffect(() => {
    if (!delivery.success || lines.length === 0) return;
    const { date, time } = delivery.data;
    let left = false;
    // Không đọc được giới hạn thì bỏ qua ở đây: createOrder còn kiểm tra lại.
    void getDailyLimits(date).then(
      (limits) => {
        if (left || placing.current) return;
        const context = { lines, hours: shop.deliveryHours, fullDates, now: shopTime(), limits };
        const problem = checkSchedule(date, time, context);
        if (problem) sendBack(problem.message);
      },
      () => {},
    );
    return () => {
      left = true;
    };
  }, []);

  const order = useMutation({
    mutationFn: createOrder,
    onSuccess: async (placed) => {
      // Điều hướng trước rồi mới xóa, để guard giỏ trống không đẩy về bước 1.
      await navigate(`/dat-hang/thanh-cong/${placed.token}`, { replace: true });
      clearCart();
      draftStore.set({ delivery: {}, orderer: {} });
    },
    onError: (error) => {
      placing.current = false;
      if (error instanceof OrderRejectedError) sendBack(error.message);
    },
  });

  if (!placing.current) {
    if (lines.length === 0) return <Navigate to="/gio-hang" replace />;
    if (!delivery.success) return <Navigate to={DELIVERY_PATH} replace />;
  }

  const onSubmit = handleSubmit((orderer) => {
    if (placing.current || !delivery.success) return;
    placing.current = true;
    order.mutate({
      requestId: requestId.current,
      lines,
      delivery: delivery.data,
      orderer,
      expectedTotal: orderTotals(lines, shop.shippingFee).total,
    });
  });

  const input = (name: keyof OrdererDraft) => ({
    id: name,
    className: field,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    ...register(name),
  });
  const totals = orderTotals(lines, shop.shippingFee);
  const payNow = watch("payMode") === "full" ? totals.total : totals.deposit;

  return (
    <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-7">
        <section className={`${card} flex flex-col gap-4`}>
          <h1 className="border-b border-border pb-3 text-base font-semibold">Thông tin người đặt</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field name="name" label="Họ và tên người đặt" error={errors.name?.message}>
              <input type="text" autoComplete="name" {...input("name")} />
            </Field>
            <Field name="phone" label="Số điện thoại liên hệ" error={errors.phone?.message}>
              <input type="tel" autoComplete="tel" {...input("phone")} />
            </Field>
            <Field name="email" label="Email" error={errors.email?.message} hint="Dùng để tra cứu đơn và nhận thông báo">
              <input type="email" autoComplete="email" {...input("email")} />
            </Field>
            <Field name="note" label="Ghi chú cho tiệm hoa" optional>
              <input type="text" {...input("note")} />
            </Field>
          </div>
        </section>

        {delivery.success && <DeliveryRecap delivery={delivery.data} />}

        <fieldset className={`${card} flex flex-col gap-3`}>
          <legend className="sr-only">Thanh toán chuyển khoản</legend>
          <h2 className="text-base font-semibold" aria-hidden>Thanh toán chuyển khoản</h2>
          <PayOption
            title="Thanh toán đủ 100%"
            amount={totals.total}
            note="Không cần thu tiền mặt khi giao hoa"
            input={{ value: "full", ...register("payMode") }}
          />
          <PayOption
            title="Đặt cọc trước 30%"
            amount={totals.deposit}
            note={`70% còn lại (${formatVnd(totals.remaining)}) thanh toán khi nhận`}
            input={{ value: "deposit", ...register("payMode") }}
          />
          <p className="text-xs text-muted-foreground">
            Đơn hàng chưa chuyển khoản sẽ tự động hủy sau <strong>2 giờ làm việc</strong> kể từ lúc đặt.
          </p>
        </fieldset>
      </div>
      <div className="lg:col-span-5">
        <OrderSummary
          lines={lines}
          shippingFee={shop.shippingFee}
          extra={<SummaryRow label="Cần chuyển khoản ngay" value={formatVnd(payNow)} className="font-semibold text-link" />}
        >
          {order.isError && !(order.error instanceof OrderRejectedError) && (
            <p role="alert" className="text-sm text-destructive">Không đặt được đơn, vui lòng thử lại.</p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link to={DELIVERY_PATH} className={`${btnOutline} sm:flex-1`}>Quay lại</Link>
            <button type="submit" disabled={order.isPending} className={`${btnPrimary} sm:flex-[2]`}>
              Đặt đơn
            </button>
          </div>
        </OrderSummary>
      </div>
    </form>
  );
}

function DeliveryRecap({ delivery }: { delivery: DeliveryDraft }) {
  return (
    <section className={`${card} flex flex-col gap-2 text-sm`}>
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-base font-semibold">Xem lại thông tin giao hàng</h2>
        <Link to={DELIVERY_PATH} className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline">
          <Pencil className="size-4" aria-hidden />
          Sửa
        </Link>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <span className="text-muted-foreground">Thời gian nhận hoa</span>
        <span className="font-mono">{`${delivery.date.split("-").reverse().join("/")} • ${delivery.time}`}</span>
      </div>
      <p>
        Người nhận: <strong>{delivery.name}</strong> ({delivery.phone})
      </p>
      <p className="break-words">{delivery.address}</p>
      {delivery.card && <p className="break-words text-muted-foreground">Thiệp: "{delivery.card}"</p>}
    </section>
  );
}

type PayOptionProps = {
  title: string;
  amount: number;
  note: string;
  input: React.ComponentProps<"input">;
};

function PayOption({ title, amount, note, input }: PayOptionProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-checked:border-link has-checked:bg-muted">
      <input type="radio" className="mt-1 accent-link" {...input} />
      <span className="flex flex-1 flex-col gap-1">
        <span className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
          <span>{title}</span>
          <span className="font-mono tabular-nums">{formatVnd(amount)}</span>
        </span>
        <span className="text-xs text-muted-foreground">{note}</span>
      </span>
    </label>
  );
}
