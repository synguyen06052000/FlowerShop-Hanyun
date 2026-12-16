import { useQuery } from "@tanstack/react-query";
import { Button, Layout, Menu } from "antd";
import { CalendarDays, ChartColumn, LayoutDashboard, ReceiptText, SlidersHorizontal, Flower2, Users } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router";
import { getShopConfig } from "@/shared/shop/api";
import { useAdmin, useLogout } from "./auth/useAdmin";

const ITEMS = [
  { key: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "/admin/don-hang", label: "Đơn hàng", icon: ReceiptText },
  { key: "/admin/lich-giao", label: "Lịch giao hàng", icon: CalendarDays },
  { key: "/admin/san-pham", label: "Sản phẩm & Danh mục", icon: Flower2 },
  { key: "/admin/cau-hinh", label: "Cấu hình", icon: SlidersHorizontal },
  { key: "/admin/khach-hang", label: "Khách hàng", icon: Users },
  { key: "/admin/bao-cao", label: "Báo cáo", icon: ChartColumn },
];

const BORDER = "1px solid #D9A8B9";

/** "Quỳnh Anh" → "QA". */
const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(-2).map((word) => word.charAt(0).toUpperCase()).join("");

export default function AdminLayout() {
  const { pathname } = useLocation();
  const me = useAdmin();
  const logout = useLogout();
  const config = useQuery({ queryKey: ["admin", "shop-config"], queryFn: getShopConfig });
  // Trang danh mục nằm chung với sản phẩm.
  const selected = ITEMS.find((item) => pathname.replace("/danh-muc", "/san-pham").startsWith(item.key))?.key;
  const hours = config.data?.workingHours;
  const name = me.data?.fullName ?? "";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider breakpoint="lg" collapsedWidth={0} width={240} theme="light" style={{ borderRight: BORDER }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "16px 24px" }}>
            <img src="/images/hanyun_flower_logo.jpg" alt="" width={32} height={32} style={{ border: BORDER, objectFit: "cover" }} />
            <div>
              <h1 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Hanyun Admin</h1>
              <div style={{ fontSize: 12, color: "#7D6870" }}>Quản trị tiệm hoa</div>
            </div>
          </div>
          <nav aria-label="Menu quản trị" style={{ flex: 1 }}>
            <Menu
              mode="inline"
              selectedKeys={selected ? [selected] : []}
              items={ITEMS.map(({ key, label, icon: Icon }) => ({
                key,
                icon: <Icon size={16} aria-hidden />,
                label: <Link to={key}>{label}</Link>,
              }))}
            />
          </nav>
          {hours && (
            <div style={{ margin: 16, padding: 12, border: BORDER, background: "#FFF8FA", fontSize: 12 }}>
              <div>Giờ làm việc shop</div>
              <div style={{ color: "#7D6870" }}>{`${hours.open} – ${hours.close} (GMT+7)`}</div>
            </div>
          )}
        </div>
      </Layout.Sider>
      <Layout>
        <Layout.Header
          style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, borderBottom: BORDER, height: 56, padding: "0 24px" }}
        >
          <span
            aria-hidden
            style={{ width: 32, height: 32, borderRadius: "50%", background: "#F8EEF1", color: "#A64F70", display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600, lineHeight: 1 }}
          >
            {initials(name)}
          </span>
          <span>{name}</span>
          <Button onClick={() => logout.mutate()}>Đăng xuất</Button>
        </Layout.Header>
        <Layout.Content style={{ padding: 24 }}>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
