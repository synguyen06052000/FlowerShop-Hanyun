import { Link } from "react-router";
import { minPrice } from "@/shared/catalog/filter";
import { useCategories } from "@/shared/catalog/queries";
import type { Product } from "@/shared/catalog/types";
import { formatVnd } from "@/shared/format";
import FavoriteButton from "./FavoriteButton";

type Props = { product: Product; heading?: "h2" | "h3" };

export default function ProductCard({ product, heading: Heading = "h3" }: Props) {
  const { data: categories = [] } = useCategories();
  const names = categories.filter((c) => product.categories.includes(c.slug)).map((c) => c.name);

  return (
    <article className="relative flex h-full flex-col rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted">
      <FavoriteButton productId={product.id} className="absolute top-4 right-4 z-10" />
      <Link to={`/mau-hoa/${product.slug}`} className="flex flex-1 flex-col gap-3">
        <img
          src={product.images[0]}
          alt={product.name}
          loading="lazy"
          className="aspect-[3/4] w-full rounded-md object-cover"
        />
        <div className="flex flex-1 flex-col justify-between gap-1">
          <div>
            <Heading className="font-heading text-lg font-semibold text-balance">{product.name}</Heading>
            <p className="text-xs text-muted-foreground">{names.join(" • ")}</p>
          </div>
          <p className="font-mono text-sm font-semibold text-link tabular-nums">Từ {formatVnd(minPrice(product))}</p>
        </div>
      </Link>
    </article>
  );
}
