import { lazy, Suspense } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";
import CustomerLayout from "@/customer/CustomerLayout";
import HomePage from "@/customer/pages/HomePage";

// Lazy để khách không phải tải Ant Design.
const AdminApp = lazy(() => import("@/admin/AdminApp"));

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <CustomerLayout />,
    children: [{ index: true, element: <HomePage /> }],
  },
  {
    path: "/admin/*",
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
