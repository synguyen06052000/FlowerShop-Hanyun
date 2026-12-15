import { Cake, GraduationCap, HandHeart, Heart, MessageCircle, Phone } from "lucide-react";
import { Link } from "react-router";
import ProductCard from "@/customer/components/ProductCard";
import QueryState from "@/customer/components/QueryState";
import { btnAccent, btnOutline, btnPrimary, container } from "@/customer/styles";
import { cn } from "@/lib/utils";
import { applyFilter } from "@/shared/catalog/filter";
import { useProducts } from "@/shared/catalog/queries";
import { useShop } from "@/shared/shop/queries";

const FEATURED = [
  { slug: "sinh-nhat", name: "Sinh nhật", Icon: Cake },
  { slug: "ky-niem", name: "Kỷ niệm", Icon: Heart },
  { slug: "tot-nghiep", name: "Tốt nghiệp", Icon: GraduationCap },
  { slug: "cam-on", name: "Cảm ơn", Icon: HandHeart },
];

const sectionTitle = "font-heading text-2xl font-semibold lg:text-3xl";

export default function HomePage() {
  const products = useProducts();
  const shop = useShop();
  const { open, close } = shop.deliveryHours;
  const phone = shop.hotline.replace(/\s/g, "");

  return (
    <div className="flex flex-col gap-8 pb-8">
      <section className="border-b border-border bg-gradient-to-b from-background to-card">
        <div className={cn(container, "grid items-center gap-6 py-6 lg:grid-cols-2 lg:py-8")}>
          <div className="flex flex-col gap-4 lg:pr-6">
            <h1 className="font-heading text-[32px] leading-tight font-semibold text-balance lg:text-[44px]">
              Hoa bó thủ công, gửi trọn tâm ý đúng giờ hẹn
            </h1>
            <p className="max-w-prose text-pretty text-muted-foreground">
              Mỗi bó hoa tại Hanyun được chọn cành tươi và bó riêng theo đơn. Vui lòng đặt trước ít nhất 24 giờ để
              tiệm chuẩn bị chỉn chu nhất.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/mau-hoa" className={btnAccent}>Chọn mẫu hoa đặt trước</Link>
              <Link to="/tra-cuu" className={btnOutline}>Tra cứu đơn hàng</Link>
            </div>
          </div>
          <img
            src="/images/hero_pastel_peony.jpg"
            alt="Bó hoa mẫu đơn và hồng pastel thiết kế bởi Hanyun"
            className="mx-auto aspect-[3/4] w-full max-w-md rounded-xl border border-border object-cover lg:mr-0"
          />
        </div>
      </section>

      <section className={cn(container, "flex flex-col gap-4")}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={sectionTitle}>Danh mục nổi bật</h2>
          <Link to="/mau-hoa" className="shrink-0 text-sm font-medium text-link hover:underline">
            Xem tất cả mẫu hoa
          </Link>
        </div>
        <QueryState query={products}>
          {(list) => (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              {FEATURED.map(({ slug, name, Icon }) => (
                <Link
                  key={slug}
                  to={`/mau-hoa?danh-muc=${slug}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-4 hover:bg-muted"
                >
                  <span className="flex flex-col gap-1">
                    <span className="font-heading text-lg font-semibold">{name}</span>
                    <span className="text-xs text-muted-foreground">
                      {list.filter((p) => p.categories.includes(slug)).length} mẫu hoa
                    </span>
                  </span>
                  <Icon className="size-5 text-link" aria-hidden />
                </Link>
              ))}
            </div>
          )}
        </QueryState>
      </section>

      <section className={cn(container, "flex flex-col gap-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={sectionTitle}>Được yêu thích nhất</h2>
          <Link to="/mau-hoa" className="shrink-0 text-sm font-medium text-link hover:underline">
            Khám phá thêm
          </Link>
        </div>
        <QueryState query={products}>
          {(list) => (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {applyFilter(list, { q: "", category: null, price: "all", sort: "bestseller" })
                .slice(0, 4)
                .map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
            </div>
          )}
        </QueryState>
      </section>

      <section className={container}>
        <div className="flex flex-col justify-between gap-6 rounded-xl border border-border bg-muted p-6 lg:flex-row lg:items-center">
          <div className="flex max-w-prose flex-col gap-2 text-sm text-muted-foreground">
            <h2 className="font-heading text-xl font-semibold text-foreground">Tiệm hoa Hanyun — Đặt trước &amp; Tư vấn</h2>
            <p>
              <strong className="text-foreground">Địa chỉ cửa hàng:</strong> {shop.address}
            </p>
            <p>
              <strong className="text-foreground">Giờ làm việc &amp; giao hoa:</strong>{" "}
              <span className="tabular-nums">{open} – {close}</span> mỗi ngày (giờ Việt Nam) • Email:{" "}
              <span className="font-mono text-xs">{shop.email}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <a href={`tel:${phone}`} className={btnOutline}>
              <Phone className="size-4 text-link" aria-hidden />
              <span className="tabular-nums">{shop.hotline}</span>
            </a>
            <a href={`https://zalo.me/${phone}`} target="_blank" rel="noreferrer" className={btnPrimary}>
              <MessageCircle className="size-4" aria-hidden />
              Chat Zalo ngay
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
