import { API_BASE_URL } from "@/shared/api/client";

// `/auth/google/login` là hợp đồng với backend (xem plan nền backend).
export function googleLoginUrl(returnTo: string): string {
  return `${API_BASE_URL}/auth/google/login?return_to=${encodeURIComponent(returnTo)}`;
}

export function startGoogleLogin(returnTo: string): void {
  window.location.href = googleLoginUrl(returnTo);
}
