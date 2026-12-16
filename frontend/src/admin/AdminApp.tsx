import { StyleProvider } from "@ant-design/cssinjs";
import { ConfigProvider, Result } from "antd";
import viVN from "antd/locale/vi_VN";
import { Navigate, Route, Routes } from "react-router";
import AdminLayout from "./AdminLayout";
import AuthGate from "./auth/AuthGate";
import LoginPage from "./auth/LoginPage";
import DeliveryPage from "./calendar/DeliveryPage";
import CustomersPage from "./customers/CustomersPage";
import { adminTheme } from "./theme";
import OrdersPage from "./orders/OrdersPage";
import DashboardPage from "./reports/DashboardPage";
import ReportsPage from "./reports/ReportsPage";
import ProductsPage from "./products/ProductsPage";
import SettingsPage from "./settings/SettingsPage";

export default function AdminApp() {
  // `layer` đưa CSS của antd vào @layer antd (thứ tự khai báo ở index.css).
  return (
    <StyleProvider layer>
      <ConfigProvider locale={viVN} theme={adminTheme}>
        <Routes>
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route element={<AuthGate />}>
            <Route element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="bao-cao" element={<ReportsPage />} />
              <Route path="don-hang" element={<OrdersPage />} />
              <Route path="lich-giao" element={<DeliveryPage />} />
              <Route path="khach-hang" element={<CustomersPage />} />
              <Route path="san-pham" element={<ProductsPage />} />
              <Route path="danh-muc" element={<ProductsPage />} />
              <Route path="cau-hinh" element={<SettingsPage />} />
              <Route path="*" element={<Result status="404" title="Không tìm thấy trang quản trị." />} />
            </Route>
          </Route>
        </Routes>
      </ConfigProvider>
    </StyleProvider>
  );
}
