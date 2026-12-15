import { useQuery } from "@tanstack/react-query";
import { CONTACT, FALLBACK_CONFIG, getFullDates, getShopConfig } from "./api";

export const useShopConfig = () =>
  useQuery({ queryKey: ["shop", "config"], queryFn: getShopConfig, staleTime: 60_000 });

/** Giờ giao và thông tin liên hệ để hiển thị; dùng giá trị mặc định khi chưa tải xong. */
export function useShop() {
  const { data } = useShopConfig();
  return { ...CONTACT, ...(data ?? FALLBACK_CONFIG) };
}

export const useFullDates = () => useQuery({ queryKey: ["shop", "full-dates"], queryFn: getFullDates });
