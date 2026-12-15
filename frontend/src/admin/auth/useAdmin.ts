import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMe, login, logout } from "./api";

export const ME_KEY = ["admin", "me"];

export const useAdmin = () => useQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: Infinity });

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (values: { email: string; password: string }) => login(values.email, values.password),
    onSuccess: (user) => client.setQueryData(ME_KEY, user),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // Bỏ hết dữ liệu quản trị đã tải để người đăng nhập sau không thấy.
      client.removeQueries({ predicate: (query) => query.queryKey[0] === "admin" && query.queryKey[1] !== "me" });
      client.setQueryData(ME_KEY, null);
    },
  });
}
