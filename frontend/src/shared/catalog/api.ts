import { CATEGORIES, PRODUCTS } from "./mockCatalog";
import type { Category, Product } from "./types";

export async function listProducts(): Promise<Product[]> {
  return PRODUCTS;
}

export async function getProduct(slug: string): Promise<Product | null> {
  return PRODUCTS.find((product) => product.slug === slug) ?? null;
}

export async function listCategories(): Promise<Category[]> {
  return CATEGORIES;
}
