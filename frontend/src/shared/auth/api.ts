import { ApiError, apiFetch } from "@/shared/api/client";

export type CurrentUser = { id: number; email: string; fullName: string; phone: string | null };

type ApiUser = { id: number; email: string; full_name: string; phone: string | null };

const toUser = (user: ApiUser): CurrentUser => ({
  id: user.id,
  email: user.email,
  fullName: user.full_name,
  phone: user.phone,
});

const post = (body: unknown) => ({ method: "POST", body: JSON.stringify(body) }) satisfies RequestInit;

/** Câu lỗi tiếng Việt của backend; không có (lỗi mạng, lỗi kiểm tra dữ liệu) thì dùng câu dự phòng. */
export function messageOf(error: unknown, fallback: string): string {
  const detail = error instanceof ApiError ? (error.body as { detail?: unknown } | undefined)?.detail : undefined;
  return typeof detail === "string" && detail ? detail : fallback;
}

/** Khách chưa đăng nhập (401) là bình thường: trả về null. */
export async function getMe(): Promise<CurrentUser | null> {
  try {
    return toUser(await apiFetch<ApiUser>("/auth/me"));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function login(email: string, password: string): Promise<CurrentUser> {
  return toUser(await apiFetch<ApiUser>("/auth/login", post({ email, password })));
}

export async function register(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}): Promise<CurrentUser> {
  const { fullName, ...rest } = input;
  return toUser(await apiFetch<ApiUser>("/auth/register", post({ ...rest, full_name: fullName })));
}

export async function logout(): Promise<void> {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}

export async function updateProfile(input: { fullName?: string; phone?: string }): Promise<CurrentUser> {
  const body = {
    ...(input.fullName !== undefined && { full_name: input.fullName }),
    ...(input.phone !== undefined && { phone: input.phone }),
  };
  return toUser(await apiFetch<ApiUser>("/auth/me", { method: "PATCH", body: JSON.stringify(body) }));
}

export async function changePassword(current: string, next: string): Promise<void> {
  await apiFetch<void>("/auth/me/password", post({ current_password: current, new_password: next }));
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiFetch<void>("/auth/password-reset/request", post({ email }));
}

export async function confirmPasswordReset(token: string, newPassword: string): Promise<void> {
  await apiFetch<void>("/auth/password-reset/confirm", post({ token, new_password: newPassword }));
}
