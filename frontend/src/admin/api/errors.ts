import { ApiError } from "@/shared/api/client";

/** Câu để hiện cho chủ tiệm: nguyên văn lý do của server, hoặc câu chung khi không có. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const detail = (error.body as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const first = detail[0] as { msg?: unknown } | undefined;
      return typeof first?.msg === "string" ? first.msg : "Dữ liệu không hợp lệ.";
    }
    if (error.status === 413) return "Tệp quá lớn.";
    if (error.status >= 500) return "Máy chủ đang gặp lỗi, vui lòng thử lại.";
  }
  return "Không kết nối được máy chủ, vui lòng thử lại.";
}
