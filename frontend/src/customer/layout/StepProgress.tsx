import { CircleCheck } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

export type Step = 1 | 2 | 3 | 4;

const STEPS = [
  { label: "Giỏ hàng", to: "/gio-hang" },
  { label: "Giao hàng", to: "/dat-hang/giao-hang" },
  { label: "Thanh toán", to: "/dat-hang/thanh-toan" },
  { label: "Chuyển khoản", to: "" },
];

const pill = "inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium";
const badge = "size-5 rounded-full text-center font-mono leading-5";

export default function StepProgress({ current }: { current: Step }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <span className="text-sm font-medium">
          Bước {current}/4 · {STEPS[current - 1].label}
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          {STEPS.map((step, i) => (
            <span
              key={step.label}
              className={cn(
                "h-1.5 rounded-full",
                i + 1 === current ? "w-6 bg-primary-hover" : "w-3",
                i + 1 < current && "bg-tertiary",
                i + 1 > current && "bg-border",
              )}
            />
          ))}
        </span>
      </div>
      <nav aria-label="Tiến độ đặt hàng" className="hidden items-center gap-2 sm:flex">
        {STEPS.map((step, i) => {
          const number = i + 1;
          // Đặt đơn xong (bước 4) thì không quay lại sửa được nữa.
          const done = number < current;
          return (
            <Fragment key={step.label}>
              {i > 0 && <span className={cn("h-px flex-1", number <= current ? "bg-tertiary" : "bg-border")} />}
              {done && current < 4 ? (
                <Link to={step.to} className={cn(pill, "border-transparent bg-tertiary-container text-on-tertiary-container")}>
                  <CircleCheck className="size-4" aria-hidden />
                  {step.label}
                </Link>
              ) : (
                <span
                  aria-current={number === current ? "step" : undefined}
                  className={cn(
                    pill,
                    number === current && "border-transparent bg-primary",
                    done && "border-transparent bg-tertiary-container text-on-tertiary-container",
                    number > current && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? (
                    <CircleCheck className="size-4" aria-hidden />
                  ) : (
                    <span className={cn(badge, number === current ? "bg-card" : "bg-muted")}>{number}</span>
                  )}
                  {step.label}
                </span>
              )}
            </Fragment>
          );
        })}
      </nav>
    </>
  );
}
