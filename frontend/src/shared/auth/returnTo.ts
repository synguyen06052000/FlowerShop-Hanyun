/** Chỉ cho quay về đường dẫn nội bộ, tránh bị đưa sang trang lạ sau khi đăng nhập. */
export function safeReturnTo(raw: string | null | undefined, fallback = "/tai-khoan"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) {
    return fallback;
  }
  return raw;
}
