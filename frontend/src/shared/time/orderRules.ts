import dayjs, { type Dayjs } from "dayjs";
import { shopTime } from "./shopTime";

export type DailyHours = { open: string; close: string };

const MINUTE_MS = 60_000;

/** Dùng cho đặt trước, hạn sửa và hạn hủy. */
export function hasAtLeast24hBefore(deliveryAt: Dayjs, now: Dayjs): boolean {
  return deliveryAt.valueOf() - now.valueOf() >= 24 * 60 * MINUTE_MS;
}

function minutesOfDay(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

export function isWithinHours(at: Dayjs, hours: DailyHours): boolean {
  const local = shopTime(at);
  const minutes = local.hour() * 60 + local.minute();
  return minutes >= minutesOfDay(hours.open) && minutes <= minutesOfDay(hours.close);
}

/** Thời điểm tự hủy đơn: cộng giờ làm việc, bỏ qua thời gian ngoài giờ. */
export function paymentDeadline(
  placedAt: Dayjs,
  workingHours: DailyHours,
  workingHoursToAdd = 2,
): Dayjs {
  if (!(minutesOfDay(workingHours.open) < minutesOfDay(workingHours.close))) {
    throw new RangeError("Giờ làm việc không hợp lệ: giờ mở cửa phải trước giờ đóng cửa");
  }

  // Cộng trừ bằng mili giây và dựng lại mốc từ chuỗi ngày, để không phụ thuộc
  // múi giờ (và giờ mùa hè) của máy người dùng.
  let cursor = shopTime(placedAt);
  let remaining = workingHoursToAdd * 60 * MINUTE_MS;

  while (remaining > 0) {
    const day = cursor.format("YYYY-MM-DD");
    const open = shopTime(`${day} ${workingHours.open}`);
    const close = shopTime(`${day} ${workingHours.close}`);

    if (cursor.valueOf() < open.valueOf()) {
      cursor = open;
    } else if (cursor.valueOf() >= close.valueOf()) {
      const nextDay = dayjs.utc(day).add(1, "day").format("YYYY-MM-DD");
      cursor = shopTime(`${nextDay} ${workingHours.open}`);
    } else {
      const step = Math.min(remaining, close.valueOf() - cursor.valueOf());
      cursor = shopTime(new Date(cursor.valueOf() + step));
      remaining -= step;
    }
  }

  return cursor;
}
