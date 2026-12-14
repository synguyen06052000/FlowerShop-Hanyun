import type { z } from "zod";
import { createStore } from "@/shared/storage";
import type { deliverySchema, ordererSchema } from "./validation";

export type DeliveryDraft = z.infer<typeof deliverySchema>;
export type OrdererDraft = z.infer<typeof ordererSchema>;
export type CheckoutDraft = {
  delivery: Partial<DeliveryDraft>;
  orderer: Partial<OrdererDraft>;
  /** Lý do đơn bị trả về bước 2 */
  rejection?: string;
};

// Dữ liệu trong trình duyệt có thể cũ hoặc bị sửa: chỉ giữ các trường là chuỗi.
function strings(raw: unknown): Record<string, string> {
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === "string"));
}

function parse(raw: unknown): CheckoutDraft {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    delivery: strings(data.delivery),
    orderer: strings(data.orderer),
    rejection: typeof data.rejection === "string" ? data.rejection : undefined,
  };
}

/** Dữ liệu đặt hàng đang nhập dở, giữ trong tab hiện tại. */
export const draftStore = createStore("flowershop.checkout", () => sessionStorage, parse);
