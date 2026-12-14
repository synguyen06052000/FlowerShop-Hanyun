import { ApiError, apiFetch } from "@/shared/api/client";
import type { Category, Product } from "./types";

export const PLACEHOLDER_IMAGE = "/images/placeholder.svg";

type ApiProduct = Omit<Product, "id" | "createdAt" | "soldCount" | "dailyLimit"> & {
  id: number;
  created_at: string;
  sold_count: number;
  daily_limit: number;
};

// Giỏ hàng và yêu thích lưu id dạng chuỗi; mẫu chưa có ảnh dùng ảnh giữ chỗ.
function toProduct({ id, created_at, sold_count, daily_limit, images, ...product }: ApiProduct): Product {
  return {
    ...product,
    id: String(id),
    images: images.length > 0 ? images : [PLACEHOLDER_IMAGE],
    createdAt: created_at,
    soldCount: sold_count,
    dailyLimit: daily_limit,
  };
}

export async function listProducts(): Promise<Product[]> {
  return (await apiFetch<ApiProduct[]>("/catalog/products")).map(toProduct);
}

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    return toProduct(await apiFetch<ApiProduct>(`/catalog/products/${encodeURIComponent(slug)}`));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function listCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/catalog/categories");
}

/** Số bó tối đa của từng mẫu (theo id) trong một ngày. */
export async function getDailyLimits(date: string): Promise<Record<string, number>> {
  const day = await apiFetch<{ limits: Record<string, number> }>(`/catalog/days/${date}/limits`);
  return day.limits;
}
