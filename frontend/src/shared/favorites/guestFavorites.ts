export const GUEST_FAVORITES_KEY = "flowershop.guestFavorites";

// localStorage có thể hỏng dữ liệu hoặc bị chặn (chế độ riêng tư): không được làm crash trang.
export function getGuestFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(GUEST_FAVORITES_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function save(ids: string[]): void {
  try {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // Không lưu được thì thôi; giao diện vẫn dùng danh sách trả về.
  }
}

export function isGuestFavorite(productId: string): boolean {
  return getGuestFavorites().includes(productId);
}

export function toggleGuestFavorite(productId: string): string[] {
  const current = getGuestFavorites();
  const next = current.includes(productId)
    ? current.filter((id) => id !== productId)
    : [...current, productId];
  save(next);
  return next;
}

/** Gộp vào tài khoản sau khi đăng nhập. `send` lỗi thì giữ nguyên danh sách. */
export async function mergeGuestFavorites(
  send: (ids: string[]) => Promise<void>,
): Promise<void> {
  const sent = getGuestFavorites();
  if (sent.length === 0) return;
  await send(sent);
  // Chỉ bỏ những mục đã gửi, giữ mục khách vừa thêm trong lúc chờ.
  save(getGuestFavorites().filter((id) => !sent.includes(id)));
}
