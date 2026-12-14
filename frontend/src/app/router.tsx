import { lazy, Suspense } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";
import RouteError from "@/app/RouteError";
import MainLayout from "@/customer/layout/MainLayout";
import CartPage from "@/customer/pages/CartPage";
import CatalogPage from "@/customer/pages/CatalogPage";
import ComingSoonPage from "@/customer/pages/ComingSoonPage";
import DeliveryPage from "@/customer/pages/DeliveryPage";
import NotFoundPage from "@/customer/pages/NotFoundPage";
import PaymentPage from "@/customer/pages/PaymentPage";
import OrderSuccessPage from "@/customer/pages/OrderSuccessPage";
import ProductDetailPage from "@/customer/pages/ProductDetailPage";
import HomePage from "@/customer/pages/HomePage";

// Lazy để khách không phải tải Ant Design.
const AdminApp = lazy(() => import("@/admin/AdminApp"));

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <MainLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "mau-hoa", element: <CatalogPage /> },
      { path: "mau-hoa/:slug", element: <ProductDetailPage /> },
      { path: "tra-cuu", element: <ComingSoonPage /> },
      { path: "tai-khoan", element: <ComingSoonPage /> },
      { path: "don-hang/:maDon", element: <ComingSoonPage /> },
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
      { path: "/gio-hang", element: <CartPage /> },
      { path: "/dat-hang/giao-hang", element: <DeliveryPage /> },
      { path: "/dat-hang/thanh-toan", element: <PaymentPage /> },
      { path: "/dat-hang/thanh-cong/:maDon", element: <OrderSuccessPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
