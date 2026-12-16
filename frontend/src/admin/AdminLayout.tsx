import { Button, Layout, Menu, Typography } from "antd";
import { Link, Outlet, useLocation } from "react-router";
import { useAdmin, useLogout } from "./auth/useAdmin";

const ITEMS = [
  { key: "/admin/dashboard", label: "Dashboard" },
  { key: "/admin/don-hang", label: "Đơn hàng" },
  { key: "/admin/san-pham", label: "Sản phẩm" },
  { key: "/admin/danh-muc", label: "Danh mục" },
  { key: "/admin/cau-hinh", label: "Cấu hình" },
  { key: "/admin/bao-cao", label: "Báo cáo" },
];

// Chưa có backend cho các mục này.
const SOON = ["Khách hàng", "Thanh toán"];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const me = useAdmin();
  const logout = useLogout();
  const selected = ITEMS.find((item) => pathname.startsWith(item.key))?.key;

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Sider breakpoint="lg" collapsedWidth={0} width={220} theme="dark">
        <Typography.Title level={1} style={{ margin: 0, padding: 16, fontSize: 20, color: "#fff" }}>
          Hanyun
        </Typography.Title>
        <nav aria-label="Menu quản trị">
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={selected ? [selected] : []}
            items={[
              ...ITEMS.map((item) => ({ key: item.key, label: <Link to={item.key}>{item.label}</Link> })),
              ...SOON.map((label) => ({ key: label, label: `${label} (sắp có)`, disabled: true })),
            ]}
          />
        </nav>
      </Layout.Sider>
      <Layout>
        <Layout.Header
          style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12, background: "#fff" }}
        >
          <span>{me.data?.fullName}</span>
          <Button onClick={() => logout.mutate()}>Đăng xuất</Button>
        </Layout.Header>
        <Layout.Content style={{ padding: 24 }}>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
