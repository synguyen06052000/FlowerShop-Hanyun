import { shopTime } from "@/shared/time/shopTime";

/** 2099-02-12 → 12/02/2099 */
export const dmy = (date: string): string => date.split("-").reverse().join("/");

/** Thời điểm ISO của server → "HH:mm DD/MM/YYYY" giờ Việt Nam. */
export const stamp = (iso: string): string => shopTime(iso).format("HH:mm DD/MM/YYYY");
