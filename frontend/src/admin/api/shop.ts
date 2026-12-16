import { apiFetch } from "@/shared/api/client";

export type Settings = {
  delivery_open: string;
  delivery_close: string;
  working_open: string;
  working_close: string;
  default_order_limit: number;
  shipping_fee: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
};

export type Day = { date: string; delivery_open: string; delivery_close: string; order_limit: number };
/** `null` là dùng giá trị mặc định của cấu hình chung. */
export type DayOverride = { delivery_open: string | null; delivery_close: string | null; order_limit: number | null };

export const getSettings = () => apiFetch<Settings>("/admin/shop/settings");
export const saveSettings = (body: Settings) =>
  apiFetch<Settings>("/admin/shop/settings", { method: "PUT", body: JSON.stringify(body) });

/** Giá trị đang áp dụng cho một ngày (đã gồm phần ghi đè). */
export const getDay = (date: string) => apiFetch<Day>(`/shop/days/${date}`);
export const saveDay = (date: string, body: DayOverride) =>
  apiFetch<Day>(`/admin/shop/days/${date}`, { method: "PUT", body: JSON.stringify(body) });
export const resetDay = (date: string) => apiFetch<void>(`/admin/shop/days/${date}`, { method: "DELETE" });
/** Các ngày từ hôm nay có cấu hình riêng. */
export const listSpecialDays = () => apiFetch<Day[]>("/admin/shop/days");
