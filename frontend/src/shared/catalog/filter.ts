import { normalizeSearch } from "@/shared/format";
import type { Product } from "./types";

const PRICES = ["all", "under600", "600to900", "over900"] as const;
const SORTS = ["bestseller", "newest", "price-asc", "price-desc"] as const;

export type CatalogFilter = {
  q: string;
  category: string | null;
  price: (typeof PRICES)[number];
  sort: (typeof SORTS)[number];
};

/** Giá "Từ …": giá của kích thước rẻ nhất. */
export function minPrice(product: Product): number {
  return Math.min(...product.sizes.map((size) => size.price));
}

const IN_RANGE: Record<CatalogFilter["price"], (price: number) => boolean> = {
  all: () => true,
  under600: (price) => price < 600_000,
  "600to900": (price) => price >= 600_000 && price <= 900_000,
  over900: (price) => price > 900_000,
};

const COMPARE: Record<CatalogFilter["sort"], (a: Product, b: Product) => number> = {
  bestseller: (a, b) => b.soldCount - a.soldCount,
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  "price-asc": (a, b) => minPrice(a) - minPrice(b),
  "price-desc": (a, b) => minPrice(b) - minPrice(a),
};

export function applyFilter(products: Product[], filter: CatalogFilter): Product[] {
  const q = normalizeSearch(filter.q);
  return products
    .filter(
      (product) =>
        normalizeSearch(product.name).includes(q) &&
        (filter.category === null || product.categories.includes(filter.category)) &&
        IN_RANGE[filter.price](minPrice(product)),
    )
    .sort(COMPARE[filter.sort]);
}

function oneOf<T extends string>(allowed: readonly T[], value: string | null): T {
  return allowed.includes(value as T) ? (value as T) : allowed[0];
}

export function parseFilter(params: URLSearchParams): CatalogFilter {
  return {
    q: params.get("q") ?? "",
    category: params.get("danh-muc"),
    price: oneOf(PRICES, params.get("gia")),
    sort: oneOf(SORTS, params.get("sap-xep")),
  };
}
