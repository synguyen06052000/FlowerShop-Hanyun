import { Menu, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { container } from "@/customer/styles";
import { cn } from "@/lib/utils";
import { useCurrentUser, useLogout } from "@/shared/auth/useCurrentUser";

const NAV = [
  { to: "/", label: "Trang chủ" },
  { to: "/mau-hoa", label: "Mẫu hoa" },
  { to: "/tra-cuu", label: "Tra cứu đơn" },
  { to: "/tai-khoan", label: "Tài khoản" },
];

function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2">
      <img src="/images/hanyun_flower_logo.jpg" alt="" className="size-10 rounded-full border border-border object-cover" />
      <span className="flex flex-col">
        <span className="font-heading text-lg leading-none font-semibold">Hanyun</span>
        <span className="text-xs text-muted-foreground">Tiệm hoa đặt trước</span>
      </span>
    </Link>
  );
}

export default function SiteHeader({ cartCount }: { cartCount: number }) {
  const [menuOpen, setMenuOpen] = useState(false);
  // Header không bị unmount giữa các trang: chuyển trang bằng bất kỳ cách nào thì đóng menu.
  const { key } = useLocation();
  const [seenKey, setSeenKey] = useState(key);
  if (key !== seenKey) {
    setSeenKey(key);
    setMenuOpen(false);
  }

  const me = useCurrentUser().data;
  const signOut = useLogout();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div className={cn(container, "flex items-center justify-between gap-3 py-3")}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Mở menu điều hướng"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex size-10 items-center justify-center rounded-full hover:bg-muted lg:hidden"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <Logo />
        </div>
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-6 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "border-b-2 py-1 text-sm font-medium",
                  isActive ? "border-link text-link" : "border-transparent text-muted-foreground hover:text-foreground",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
        {me ? (
          <span className="hidden items-center gap-2 text-xs sm:flex">
            <span className="max-w-32 truncate font-medium">{me.fullName}</span>
            <button type="button" onClick={() => void signOut()} className="rounded-full border border-border px-3 py-1.5 font-medium hover:bg-muted">
              Đăng xuất
            </button>
          </span>
        ) : (
          <Link to="/dang-nhap" className="hidden rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted sm:inline-flex">
            Đăng nhập
          </Link>
        )}
        <Link
          to="/gio-hang"
          aria-label={`Giỏ hàng có ${cartCount} sản phẩm`}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
        >
          <ShoppingBag className="size-4" aria-hidden />
          <span className="hidden sm:inline">Giỏ hàng</span>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 tabular-nums">
            {cartCount}
          </span>
        </Link>
        </div>
      </div>
      {menuOpen && (
        <nav aria-label="Menu di động" className="flex flex-col gap-2 border-t border-border bg-muted px-4 py-3 lg:hidden">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => cn("py-1 text-sm font-medium", isActive && "text-link")}
            >
              {item.label}
            </NavLink>
          ))}
          {me ? (
            <button type="button" onClick={() => void signOut()} className="py-1 text-left text-sm font-medium">
              Đăng xuất ({me.fullName})
            </button>
          ) : (
            <NavLink to="/dang-nhap" onClick={() => setMenuOpen(false)} className="py-1 text-sm font-medium">
              Đăng nhập
            </NavLink>
          )}
        </nav>
      )}
    </header>
  );
}
