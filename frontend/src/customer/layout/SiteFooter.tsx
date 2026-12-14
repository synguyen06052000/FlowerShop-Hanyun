import { container } from "@/customer/styles";
import { SHOP } from "@/shared/shop/api";
import { cn } from "@/lib/utils";

export default function SiteFooter() {
  const { open, close } = SHOP.deliveryHours;
  return (
    <footer className="border-t border-border bg-card">
      <div className={cn(container, "flex flex-col justify-between gap-3 py-6 text-xs text-muted-foreground sm:flex-row")}>
        <span>© 2026 Tiệm hoa Hanyun — {SHOP.address}</span>
        <span className="tabular-nums">
          Hotline: {SHOP.hotline} • Giờ giao: {open} – {close}
        </span>
      </div>
    </footer>
  );
}
