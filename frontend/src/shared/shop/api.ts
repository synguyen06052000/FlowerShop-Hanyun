import { apiFetch } from "@/shared/api/client";
import type { DailyHours } from "@/shared/time/orderRules";
import { shopTime } from "@/shared/time/shopTime";

export type ShopConfig = {
  deliveryHours: DailyHours;
  workingHours: DailyHours;
  shippingFee: number;
  bank: { name: string; accountNumber: string; accountHolder: string };
};

/** Thông tin liên hệ chưa có trong backend nên để ở giao diện. */
export const CONTACT = {
  hotline: "0903 842 168",
  email: "cskh@hanyun.vn",
  address: "128 Nguyễn Đình Chiểu, P. Võ Thị Sáu, Quận 3, TP.HCM",
};

/** Chỉ để hiển thị khi cấu hình chưa tải xong; màn tính tiền luôn chờ cấu hình thật. */
export const FALLBACK_CONFIG: ShopConfig = {
  deliveryHours: { open: "07:00", close: "21:00" },
  workingHours: { open: "07:00", close: "21:00" },
  shippingFee: 30_000,
  bank: { name: "", accountNumber: "", accountHolder: "" },
};

type ApiConfig = {
  delivery_open: string;
  delivery_close: string;
  working_open: string;
  working_close: string;
  shipping_fee: number;
  bank: { name: string; account_number: string; account_holder: string };
};

export async function getShopConfig(): Promise<ShopConfig> {
  const config = await apiFetch<ApiConfig>("/shop/config");
  return {
    deliveryHours: { open: config.delivery_open, close: config.delivery_close },
    workingHours: { open: config.working_open, close: config.working_close },
    shippingFee: config.shipping_fee,
    bank: {
      name: config.bank.name,
      accountNumber: config.bank.account_number,
      accountHolder: config.bank.account_holder,
    },
  };
}

/** Những ngày tiệm đã nhận đủ đơn trong một năm tới (giờ Việt Nam). */
export async function getFullDates(): Promise<string[]> {
  const today = shopTime();
  const params = new URLSearchParams({
    from: today.format("YYYY-MM-DD"),
    to: today.add(365, "day").format("YYYY-MM-DD"),
  });
  return (await apiFetch<{ dates: string[] }>(`/shop/full-dates?${params}`)).dates;
}
