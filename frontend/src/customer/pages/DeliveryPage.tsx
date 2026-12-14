import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router";
import DatePicker from "@/customer/components/DatePicker";
import QueryState from "@/customer/components/QueryState";
import CheckoutLayout from "@/customer/layout/CheckoutLayout";
import OrderSummary from "@/customer/layout/OrderSummary";
import { btnOutline, btnPrimary, card, field } from "@/customer/styles";
import { cartCount, resolveCart, useCart, type CartLine } from "@/shared/cart/cart";
import { useProducts } from "@/shared/catalog/queries";
import { draftStore, type DeliveryDraft } from "@/shared/checkout/draft";
import { checkSchedule, deliverySchema } from "@/shared/checkout/validation";
import { SHOP } from "@/shared/shop/api";
import { useFullDates } from "@/shared/shop/queries";
import { shopTime } from "@/shared/time/shopTime";

const range = `${SHOP.deliveryHours.open} – ${SHOP.deliveryHours.close}`;
const EMPTY: DeliveryDraft = { date: "", time: "", name: "", phone: "", address: "", card: "" };

export default function DeliveryPage() {
  const items = useCart();
  const products = useProducts();
  const fullDates = useFullDates();
  const count = products.data ? cartCount(resolveCart(items, products.data)) : undefined;

  return (
    <CheckoutLayout
      step={2}
      title="Giao hàng"
      back={{ to: "/gio-hang", label: "Quay lại giỏ hàng" }}
      subtitle={count ? `${count} bó hoa • Khung giờ giao ${range}` : undefined}
    >
      <QueryState query={products}>
        {(list) => {
          const lines = resolveCart(items, list);
          if (lines.length === 0) return <Navigate to="/gio-hang" replace />;
          return <QueryState query={fullDates}>{(full) => <DeliveryForm lines={lines} fullDates={full} />}</QueryState>;
        }}
      </QueryState>
    </CheckoutLayout>
  );
}

function DeliveryForm({ lines, fullDates }: { lines: CartLine[]; fullDates: string[] }) {
  const navigate = useNavigate();
  const { rejection } = useSyncExternalStore(draftStore.subscribe, draftStore.get);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitted },
  } = useForm<DeliveryDraft>({
    resolver: zodResolver(deliverySchema),
    defaultValues: { ...EMPTY, ...draftStore.get().delivery },
  });

  // Ghi nháp mỗi khi một ô đổi; khách đã sửa thì lý do trả đơn không còn đúng nữa.
  useEffect(() => {
    const subscription = watch((values) => {
      draftStore.set({ delivery: values, orderer: draftStore.get().orderer });
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  const onSubmit = handleSubmit((values) => {
    const problem = checkSchedule(values.date, values.time, {
      lines,
      hours: SHOP.deliveryHours,
      fullDates,
      now: shopTime(),
    });
    if (problem) return setError(problem.field, { message: problem.message });
    navigate("/dat-hang/thanh-toan");
  });

  const aria = (name: keyof DeliveryDraft) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const input = (name: keyof DeliveryDraft) => ({ id: name, className: field, ...aria(name), ...register(name) });
  const error = (name: keyof DeliveryDraft) => errors[name]?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-7">
        {rejection && (
          <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-3 text-sm text-destructive">
            {rejection}
          </p>
        )}
        <section className={`${card} flex flex-col gap-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h1 className="text-base font-semibold">Thông tin giao hàng</h1>
            <span className="text-xs text-muted-foreground">Khung giờ {range}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field name="date" label="Ngày nhận" error={error("date")}>
              <DatePicker
                labelId="date-label"
                value={watch("date")}
                onChange={(date) => setValue("date", date, { shouldValidate: isSubmitted })}
                hours={SHOP.deliveryHours}
                fullDates={fullDates}
                now={shopTime()}
                invalid={Boolean(errors.date)}
                describedBy={errors.date ? "date-error" : undefined}
              />
            </Field>
            <Field name="time" label="Giờ nhận" error={error("time")}>
              <input type="time" min={SHOP.deliveryHours.open} max={SHOP.deliveryHours.close} {...input("time")} />
            </Field>
            <Field name="name" label="Tên người nhận" error={error("name")}>
              <input type="text" {...input("name")} />
            </Field>
            <Field name="phone" label="Số điện thoại người nhận" error={error("phone")}>
              <input type="tel" {...input("phone")} />
            </Field>
            <Field name="address" label="Địa chỉ giao hoa" error={error("address")} className="sm:col-span-2">
              <input type="text" {...input("address")} />
            </Field>
            <Field name="card" label="Lời nhắn trên thiệp" error={error("card")} optional className="sm:col-span-2">
              <textarea rows={3} {...input("card")} />
            </Field>
          </div>
        </section>
      </div>
      <div className="lg:col-span-5">
        <OrderSummary lines={lines} shippingFee={SHOP.shippingFee}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link to="/gio-hang" className={`${btnOutline} sm:flex-1`}>Quay lại</Link>
            <button type="submit" className={`${btnPrimary} sm:flex-[2]`}>
              Tiếp tục
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </OrderSummary>
      </div>
    </form>
  );
}

type FieldProps = {
  name: keyof DeliveryDraft;
  label: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
};

function Field({ name, label, error, optional, className, children }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <label id={`${name}-label`} htmlFor={name === "date" ? undefined : name} className="text-xs font-medium">
        {label} {!optional && <span className="text-destructive" aria-hidden>*</span>}
      </label>
      {children}
      {error && (
        <span id={`${name}-error`} className="text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
