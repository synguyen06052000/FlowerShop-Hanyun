import type { DailyHours } from "@/shared/time/orderRules";
import { shopTime } from "@/shared/time/shopTime";

export type ShopConfig = {
  deliveryHours: DailyHours;
  workingHours: DailyHours;
  shippingFee: number;
  hotline: string;
  email: string;
  address: string;
  bank: { name: string; accountNumber: string; accountHolder: string };
};

// Dữ liệu mẫu cho đến khi có backend. Tài khoản ngân hàng là giả.
export const SHOP: ShopConfig = {
  deliveryHours: { open: "07:00", close: "21:00" },
  workingHours: { open: "07:00", close: "21:00" },
  shippingFee: 30_000,
  hotline: "0903 842 168",
  email: "cskh@hanyun.vn",
  address: "128 Nguyễn Đình Chiểu, P. Võ Thị Sáu, Quận 3, TP.HCM",
  bank: { name: "Ngân hàng mẫu", accountNumber: "0000 0000 0000", accountHolder: "TIEM HOA HANYUN" },
};

export async function getShopConfig(): Promise<ShopConfig> {
  return SHOP;
}

/** Những ngày shop đã nhận đủ đơn (mẫu: ngày thứ 3 kể từ hôm nay, giờ Việt Nam). */
export async function getFullDates(): Promise<string[]> {
  return [shopTime().add(3, "day").format("YYYY-MM-DD")];
}
