const VND = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

export function formatVnd(amount: number): string {
  return `${VND.format(amount)}đ`;
}

/** Chuẩn hóa để tìm kiếm: bỏ dấu (kể cả đ), chữ thường. */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .trim();
}
