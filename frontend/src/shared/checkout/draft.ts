import type { z } from "zod";
import { onCartChange } from "@/shared/cart/cart";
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

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Ngày giờ sai dạng sẽ làm phép tính lịch ném lỗi: coi như chưa nhập. */
function deliveryFields(raw: unknown): Record<string, string> {
  const { date, time, ...rest } = strings(raw);
  return {
    ...rest,
    ...(DATE.test(date) && { date }),
    ...(TIME.test(time) && { time }),
  };
}

function parse(raw: unknown): CheckoutDraft {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    delivery: deliveryFields(data.delivery),
    orderer: strings(data.orderer),
    rejection: typeof data.rejection === "string" ? data.rejection : undefined,
  };
}

/** Dữ liệu đặt hàng đang nhập dở, giữ trong tab hiện tại. */
export const draftStore = createStore("flowershop.checkout", () => sessionStorage, parse);

/** Lý do đơn bị trả chỉ đúng với lịch và giỏ lúc đó. */
export function clearRejection(): void {
  const draft = draftStore.get();
  if (draft.rejection) draftStore.set({ ...draft, rejection: undefined });
}

onCartChange(clearRejection);
