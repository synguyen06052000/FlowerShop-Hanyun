import { lazy, Suspense } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";
import RouteError from "@/app/RouteError";
import MainLayout from "@/customer/layout/MainLayout";
import CatalogPage from "@/customer/pages/CatalogPage";
import ComingSoonPage from "@/customer/pages/ComingSoonPage";
import NotFoundPage from "@/customer/pages/NotFoundPage";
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
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
