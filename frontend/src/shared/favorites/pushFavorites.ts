import { apiFetch } from "@/shared/api/client";
import { getGuestFavorites } from "./guestFavorites";

/**
 * Sao yêu thích của khách lên tài khoản vừa đăng nhập (server bỏ qua mục trùng).
 * Giữ nguyên danh sách trên máy: giao diện vẫn đọc từ đó. Lỗi thì thôi, không chặn đăng nhập.
 */
export async function pushFavorites(): Promise<void> {
  const ids = getGuestFavorites();
  if (ids.length === 0) return;
  try {
    await apiFetch("/favorites/merge", { method: "POST", body: JSON.stringify({ product_ids: ids }) });
  } catch {
    // Lần đăng nhập sau sẽ gửi lại.
  }
}
