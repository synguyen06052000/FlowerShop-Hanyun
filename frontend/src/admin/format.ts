import { shopTime } from "@/shared/time/shopTime";

/** 2099-02-12 → 12/02/2099 */
export const dmy = (date: string): string => date.split("-").reverse().join("/");

/** Thời điểm ISO của server → "HH:mm DD/MM/YYYY" giờ Việt Nam. */
export const stamp = (iso: string): string => shopTime(iso).format("HH:mm DD/MM/YYYY");

const short = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** 9200000 → "9,2tr": đủ ngắn để ghi trên đầu cột. */
export function compactVnd(amount: number): string {
  if (amount >= 1e9) return `${short.format(amount / 1e9)} tỷ`;
  if (amount >= 1e6) return `${short.format(amount / 1e6)}tr`;
  if (amount >= 1e3) return `${short.format(amount / 1e3)}k`;
  return short.format(amount);
}
