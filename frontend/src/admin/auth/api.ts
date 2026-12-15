import { ApiError, apiFetch } from "@/shared/api/client";

export type AdminUser = { id: number; email: string; fullName: string; isAdmin: boolean };

type ApiUser = { id: number; email: string; full_name: string; is_admin: boolean };

const toUser = (user: ApiUser): AdminUser => ({
  id: user.id,
  email: user.email,
  fullName: user.full_name,
  isAdmin: user.is_admin,
});

/** Chưa đăng nhập thì là `null`, không phải lỗi. */
export async function fetchMe(): Promise<AdminUser | null> {
  try {
    return toUser(await apiFetch<ApiUser>("/auth/me"));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function login(email: string, password: string): Promise<AdminUser> {
  return toUser(await apiFetch<ApiUser>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }));
}

export async function logout(): Promise<void> {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}
