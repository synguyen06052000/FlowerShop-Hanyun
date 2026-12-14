import dayjs, { type Dayjs } from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

export const SHOP_TZ = "Asia/Ho_Chi_Minh";

// Chuỗi có giờ kèm "Z" hoặc "+07:00" đã xác định một thời điểm tuyệt đối.
const HAS_OFFSET = /\d{2}:\d{2}(:\d{2}(\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})$/i;

export function shopTime(input?: string | Date | Dayjs): Dayjs {
  if (input === undefined) return dayjs().tz(SHOP_TZ);
  if (typeof input === "string" && !HAS_OFFSET.test(input)) return dayjs.tz(input, SHOP_TZ);
  return dayjs(input).tz(SHOP_TZ);
}
