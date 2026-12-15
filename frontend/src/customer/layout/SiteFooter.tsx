import { container } from "@/customer/styles";
import { useShop } from "@/shared/shop/queries";
import { cn } from "@/lib/utils";

export default function SiteFooter() {
  const { deliveryHours: { open, close }, address, hotline } = useShop();
  return (
    <footer className="border-t border-border bg-card">
      <div className={cn(container, "flex flex-col justify-between gap-3 py-6 text-xs text-muted-foreground sm:flex-row")}>
        <span>© 2026 Tiệm hoa Hanyun — {address}</span>
        <span className="tabular-nums">
          Hotline: {hotline} • Giờ giao: {open} – {close}
        </span>
      </div>
    </footer>
  );
}
