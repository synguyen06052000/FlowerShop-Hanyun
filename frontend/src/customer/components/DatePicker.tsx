import type { Dayjs } from "dayjs";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { vi } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { field } from "@/customer/styles";
import { dateKey, isDateSelectable } from "@/shared/checkout/validation";
import { cn } from "@/lib/utils";
import type { DailyHours } from "@/shared/time/orderRules";

type Props = {
  value: string;
  onChange: (date: string) => void;
  hours: DailyHours;
  fullDates: string[];
  now: Dayjs;
  labelId: string;
  invalid?: boolean;
  describedBy?: string;
};

/** "YYYY-MM-DD" thành ngày của lịch (giờ máy), đi cặp với dateKey. */
function calendarDay(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function DatePicker({ value, onChange, hours, fullDates, now, labelId, invalid, describedBy }: Props) {
  const [open, setOpen] = useState(false);
  const selected = value ? calendarDay(value) : undefined;
  const valueId = `${labelId}-value`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className={cn(field, "flex items-center justify-between gap-2 text-left font-mono")}
      >
        <span id={valueId}>{value ? value.split("-").reverse().join("/") : "Chọn ngày"}</span>
        <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-auto" align="start">
        <Calendar
          mode="single"
          locale={vi}
          weekStartsOn={1}
          today={calendarDay(now.format("YYYY-MM-DD"))}
          defaultMonth={selected ?? calendarDay(now.add(1, "day").format("YYYY-MM-DD"))}
          selected={selected}
          onSelect={(day) => {
            if (!day) return;
            onChange(dateKey(day));
            setOpen(false);
          }}
          disabled={(day) => !isDateSelectable(dateKey(day), hours, fullDates, now)}
          modifiers={{ full: fullDates.map(calendarDay) }}
          modifiersClassNames={{ full: "line-through" }}
        />
        <p className="px-1 text-xs text-muted-foreground">Ngày gạch ngang: tiệm đã nhận đủ đơn.</p>
      </PopoverContent>
    </Popover>
  );
}
