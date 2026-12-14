import { Outlet } from "react-router";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader cartCount={0} />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
