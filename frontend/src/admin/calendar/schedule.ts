import type { Dayjs } from "dayjs";
import { shopTime } from "@/shared/time/shopTime";
import { STATUS_LABEL, type AdminOrder } from "../api/orders";

export type View = "day" | "week" | "month";

export const iso = (day: Dayjs): string => day.format("YYYY-MM-DD");

/** Thứ Hai của tuần chứa `day`. */
const monday = (day: Dayjs): Dayjs => day.subtract((day.day() + 6) % 7, "day");

export function range(view: View, anchor: Dayjs): [Dayjs, Dayjs] {
  if (view === "day") return [anchor, anchor];
  if (view === "week") return [monday(anchor), monday(anchor).add(6, "day")];
  return [anchor.startOf("month"), anchor.endOf("month")];
}

export const daysBetween = (from: Dayjs, to: Dayjs): Dayjs[] =>
  Array.from({ length: to.diff(from, "day") + 1 }, (_, i) => from.add(i, "day"));

/**
 * Đơn chưa xong mà còn dưới 2 giờ đến giờ giao (hoặc đã quá giờ).
 * Đơn đang giao chỉ tính là trễ khi đã quá giờ hẹn.
 */
export function atRisk(order: AdminOrder, now: Dayjs): boolean {
  if (order.status === "hoan_thanh" || order.status === "da_huy") return false;
  const due = shopTime(`${order.delivery.date}T${order.delivery.time}`);
  return due.diff(now, "minute") < (order.status === "dang_giao" ? 0 : 120);
}

const NOT_STARTED = { label: "Chưa chuẩn bị", background: "#FFF0DB", border: "#B9772B" };
const STYLE: Record<string, { label: string; background: string; border: string }> = {
  cho_xac_nhan: { ...NOT_STARTED, label: STATUS_LABEL.cho_xac_nhan },
  da_xac_nhan: NOT_STARTED,
  dang_chuan_bi: { label: STATUS_LABEL.dang_chuan_bi, background: "#E6EEFC", border: "#47679F" },
  dang_giao: { label: STATUS_LABEL.dang_giao, background: "#EFE8F8", border: "#7A5AA6" },
  hoan_thanh: { label: STATUS_LABEL.hoan_thanh, background: "#DEECE0", border: "#4E7D5A" },
};

export function cardLook(order: AdminOrder, now: Dayjs) {
  const look = STYLE[order.status] ?? NOT_STARTED;
  if (!atRisk(order, now)) return look;
  return { label: `Nguy cơ trễ (${look.label})`, background: "#FCE4E4", border: "#B3424A" };
}

/** "Hồng Pastel • Quận 1": một bó thì ghi tên, nhiều bó thì ghi số bó; lấy phần cuối của địa chỉ. */
export function summary(order: AdminOrder): string {
  const count = order.lines.reduce((total, line) => total + line.qty, 0);
  const what = count === 1 ? order.lines[0].name : `${count} bó hoa`;
  const area = order.delivery.address.split(",").map((part) => part.trim()).filter(Boolean).at(-1);
  return area ? `${what} • ${area}` : what;
}
