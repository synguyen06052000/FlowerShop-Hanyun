import { lazy, Suspense } from "react";
import { createBrowserRouter, Outlet, ScrollRestoration, type RouteObject } from "react-router";
import RouteError from "@/app/RouteError";
import MainLayout from "@/customer/layout/MainLayout";
import CartPage from "@/customer/pages/CartPage";
import CatalogPage from "@/customer/pages/CatalogPage";
import ComingSoonPage from "@/customer/pages/ComingSoonPage";
import DeliveryPage from "@/customer/pages/DeliveryPage";
import LookupPage from "@/customer/pages/LookupPage";
import OrderPage from "@/customer/pages/OrderPage";
import LoginPage from "@/customer/pages/LoginPage";
import ResetPasswordPage from "@/customer/pages/ResetPasswordPage";
import NotFoundPage from "@/customer/pages/NotFoundPage";
import PaymentPage from "@/customer/pages/PaymentPage";
import OrderSuccessPage from "@/customer/pages/OrderSuccessPage";
import ProductDetailPage from "@/customer/pages/ProductDetailPage";
import HomePage from "@/customer/pages/HomePage";

// Lazy để khách không phải tải Ant Design.
const AdminApp = lazy(() => import("@/admin/AdminApp"));

/** Trang mới bắt đầu từ đầu trang; Back thì về đúng chỗ đang đọc. */
function Root() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

export const pages: RouteObject[] = [
  {
    path: "/",
    element: <MainLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "mau-hoa", element: <CatalogPage /> },
      { path: "mau-hoa/:slug", element: <ProductDetailPage /> },
      { path: "tra-cuu", element: <LookupPage /> },
      { path: "tai-khoan", element: <ComingSoonPage /> },
      { path: "don-hang/:token", element: <OrderPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    path: "/admin/*",
    errorElement: <RouteError />,
    element: (
      <Suspense fallback={<p>Đang tải…</p>}>
        <AdminApp />
      </Suspense>
    ),
  },
  {
    // Các bước đặt hàng dùng khung riêng (CheckoutLayout), không có header chính.
    errorElement: <RouteError />,
    children: [
      { path: "/dang-nhap", element: <LoginPage /> },
      { path: "/dat-lai-mat-khau", element: <ResetPasswordPage /> },
      { path: "/gio-hang", element: <CartPage /> },
      { path: "/dat-hang/giao-hang", element: <DeliveryPage /> },
      { path: "/dat-hang/thanh-toan", element: <PaymentPage /> },
      { path: "/dat-hang/thanh-cong/:token", element: <OrderSuccessPage /> },
    ],
  },
];

export const routes: RouteObject[] = [{ element: <Root />, errorElement: <RouteError />, children: pages }];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
