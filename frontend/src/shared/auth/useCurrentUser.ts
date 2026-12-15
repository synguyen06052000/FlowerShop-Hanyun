import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getMe, logout } from "./api";

export const ME_KEY = ["me"] as const;
/** Dữ liệu gắn với người đang đăng nhập: bỏ hết khi đổi/đăng xuất để không lộ cho người kế tiếp. */

export function useCurrentUser() {
  return useQuery({ queryKey: ME_KEY, queryFn: getMe, retry: false, staleTime: 60_000 });
}

export function useClearPersonalData() {
  const client = useQueryClient();
  return () => {
    // Header đang theo dõi "me": đặt thẳng về khách để nó đổi ngay, không chờ tải lại.
    client.setQueryData(ME_KEY, null);
    client.removeQueries({ queryKey: ["my-orders"] });
  };
}

export function useLogout() {
  const clear = useClearPersonalData();
  return async () => {
    try {
      await logout();
    } finally {
      clear();
    }
  };
}
