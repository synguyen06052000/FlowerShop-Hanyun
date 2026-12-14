import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { container } from "@/customer/styles";
import { cn } from "@/lib/utils";
import StepProgress, { type Step } from "./StepProgress";

type Props = {
  step: Step;
  title: string;
  subtitle?: string;
  back?: { to: string; label: string };
  children: ReactNode;
};

/** Khung của 4 bước đặt hàng: header gọn và thanh tiến độ. */
export default function CheckoutLayout({ step, title, subtitle, back, children }: Props) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-background">
        <div className={cn(container, "flex flex-wrap items-center justify-between gap-3 py-3")}>
          <div className="flex flex-wrap items-center gap-3">
            {back ? (
              <Link to={back.to} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <ArrowLeft className="size-4" aria-hidden />
                {back.label}
              </Link>
            ) : (
              <Link to="/" className="flex items-center gap-2">
                <img src="/images/hanyun_flower_logo.jpg" alt="" className="size-9 rounded-full border border-border" />
                <span className="font-heading text-lg font-semibold">Hanyun</span>
              </Link>
            )}
            <span className="font-heading text-xl font-semibold">{title}</span>
          </div>
          {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
        </div>
      </header>
      <div className="border-b border-border bg-muted">
        <div className={cn(container, "py-3")}>
          <StepProgress current={step} />
        </div>
      </div>
      <main className={cn(container, "flex-1 py-6")}>{children}</main>
    </div>
  );
}
