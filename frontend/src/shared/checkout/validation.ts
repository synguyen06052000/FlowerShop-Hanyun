import type { Dayjs } from "dayjs";
import { z } from "zod";
import type { CartLine } from "@/shared/cart/cart";
import type { Product } from "@/shared/catalog/types";
import { hasAtLeast24hBefore, isWithinHours, type DailyHours } from "@/shared/time/orderRules";
import { shopTime } from "@/shared/time/shopTime";

export const CARD_MAX = 300;

const required = (message: string) => z.string().trim().min(1, message);
const phone = required("Vui lòng nhập số điện thoại.").refine(
  (value) => /^0\d{9}$/.test(value.replace(/\s/g, "")),
  "Số điện thoại gồm 10 số, bắt đầu bằng 0.",
);

export const deliverySchema = z.object({
  date: required("Vui lòng chọn ngày nhận."),
  time: required("Vui lòng chọn giờ nhận."),
  name: required("Vui lòng nhập tên người nhận."),
  phone,
  address: required("Vui lòng nhập địa chỉ giao hoa."),
  card: z.string().max(CARD_MAX, `Lời nhắn tối đa ${CARD_MAX} ký tự.`),
});

export const ordererSchema = z.object({
  name: required("Vui lòng nhập họ tên."),
  phone,
  email: z.string().trim().pipe(z.email("Vui lòng nhập email hợp lệ.")),
  note: z.string(),
  payMode: z.enum(["deposit", "full"]),
});

/** Năm/tháng/ngày đúng như ô lịch đã bấm; không đổi múi giờ. */
export function dateKey(day: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

/** Ngày còn chọn được khi giờ giao muộn nhất của ngày đó vẫn cách đủ 24 giờ. */
export function isDateSelectable(date: string, hours: DailyHours, fullDates: string[], now: Dayjs): boolean {
  return !fullDates.includes(date) && hasAtLeast24hBefore(shopTime(`${date} ${hours.close}`), now);
}

/** Sản phẩm đặt quá số bó nhận trong một ngày, cộng mọi kích thước. `limits` là giới hạn của đúng ngày giao. */
export function overDailyLimit(lines: CartLine[], limits: Record<string, number> = {}) {
  const ordered = new Map<Product, number>();
  for (const { product, qty } of lines) ordered.set(product, (ordered.get(product) ?? 0) + qty);
  return [...ordered].flatMap(([product, qty]) => {
    const limit = limits[product.id] ?? product.dailyLimit;
    return qty > limit ? [{ product, limit }] : [];
  });
}

type ScheduleContext = {
  lines: CartLine[];
  hours: DailyHours;
  fullDates: string[];
  now: Dayjs;
  limits?: Record<string, number>;
};

export function checkSchedule(
  date: string,
  time: string,
  { lines, hours, fullDates, now, limits }: ScheduleContext,
): { field: "date" | "time"; message: string } | null {
  const at = shopTime(`${date} ${time}`);
  if (!isWithinHours(at, hours)) {
    return { field: "time", message: `Vui lòng chọn giờ nhận trong khung ${hours.open} – ${hours.close}.` };
  }
  if (!hasAtLeast24hBefore(at, now)) {
    return { field: "time", message: "Cần đặt trước ít nhất 24 giờ so với giờ nhận." };
  }
  if (fullDates.includes(date)) {
    return { field: "date", message: "Ngày này tiệm đã nhận đủ đơn, vui lòng chọn ngày khác." };
  }
  const [over] = overDailyLimit(lines, limits);
  if (over) {
    const { name } = over.product;
    return {
      field: "date",
      message:
        over.limit === 0
          ? `${name} không nhận đặt trong ngày này, vui lòng chọn ngày khác.`
          : `${name} chỉ nhận tối đa ${over.limit} bó trong một ngày. Vui lòng giảm số lượng trong giỏ hàng.`,
    };
  }
  return null;
}
