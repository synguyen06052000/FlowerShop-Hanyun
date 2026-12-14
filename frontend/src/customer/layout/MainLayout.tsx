import { Outlet } from "react-router";
import { cartCount, resolveCart, useCart } from "@/shared/cart/cart";
import { useProducts } from "@/shared/catalog/queries";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

export default function MainLayout() {
  const items = useCart();
  const { data: products = [] } = useProducts();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader cartCount={cartCount(resolveCart(items, products))} />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
