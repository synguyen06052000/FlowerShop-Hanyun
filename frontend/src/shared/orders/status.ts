export const STATUS_LABEL: Record<string, string> = {
  cho_xac_nhan: "Chờ xác nhận",
  da_xac_nhan: "Đã xác nhận",
  dang_chuan_bi: "Đang chuẩn bị",
  dang_giao: "Đang giao",
  hoan_thanh: "Hoàn thành",
  da_huy: "Đã hủy",
};

/** Các bước của một đơn chưa hủy, theo thứ tự. */
export const PROGRESS = ["cho_xac_nhan", "da_xac_nhan", "dang_chuan_bi", "dang_giao", "hoan_thanh"];

export const PAYMENT_LABEL: Record<string, string> = {
  chua_thanh_toan: "Chưa thanh toán",
  da_dat_coc: "Đã đặt cọc",
  da_thanh_toan_du: "Đã thanh toán đủ",
  hoan_mot_phan: "Đã hoàn tiền một phần",
  hoan_toan_bo: "Đã hoàn tiền toàn bộ",
};

export const statusLabel = (status: string) => STATUS_LABEL[status] ?? status;
