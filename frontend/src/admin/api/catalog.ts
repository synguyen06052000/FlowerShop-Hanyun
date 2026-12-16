import { apiFetch } from "@/shared/api/client";

export type SizeCode = "nho" | "vua" | "lon";
export const SIZES: { id: SizeCode; name: string }[] = [
  { id: "nho", name: "Size Nhỏ" },
  { id: "vua", name: "Size Vừa" },
  { id: "lon", name: "Size Lớn" },
];

export type AdminCategory = { id: number; slug: string; name: string; isHidden: boolean };
export type AdminProduct = {
  id: number;
  slug: string;
  name: string;
  flowers: string;
  description: string;
  isActive: boolean;
  dailyLimit: number;
  categoryIds: number[];
  sizes: { id: SizeCode; name: string; price: number; note: string }[];
  images: { id: number; url: string }[];
};
export type ProductBody = {
  name: string;
  flowers: string;
  description: string;
  category_ids: number[];
  sizes: { id: SizeCode; price: number; note: string }[];
  daily_limit: number;
  is_active: boolean;
};
export type DayLimit = { date: string; limit: number };

type ApiCategory = { id: number; slug: string; name: string; is_hidden: boolean };
type ApiProduct = {
  id: number;
  slug: string;
  name: string;
  flowers: string;
  description: string;
  is_active: boolean;
  daily_limit: number;
  category_ids: number[];
  sizes: AdminProduct["sizes"];
  images: { id: number; url: string }[];
};

const toCategory = (c: ApiCategory): AdminCategory => ({ id: c.id, slug: c.slug, name: c.name, isHidden: c.is_hidden });
const toProduct = (p: ApiProduct): AdminProduct => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  flowers: p.flowers,
  description: p.description,
  isActive: p.is_active,
  dailyLimit: p.daily_limit,
  categoryIds: p.category_ids,
  sizes: p.sizes,
  images: p.images,
});
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const listCategories = async () => (await apiFetch<ApiCategory[]>("/admin/categories")).map(toCategory);
export const createCategory = async (name: string) =>
  toCategory(await apiFetch<ApiCategory>("/admin/categories", json("POST", { name })));
export const renameCategory = async (id: number, name: string) =>
  toCategory(await apiFetch<ApiCategory>(`/admin/categories/${id}`, json("PATCH", { name })));
export const setCategoryHidden = async (id: number, isHidden: boolean) =>
  toCategory(await apiFetch<ApiCategory>(`/admin/categories/${id}`, json("PATCH", { is_hidden: isHidden })));
export const deleteCategory = (id: number) => apiFetch<void>(`/admin/categories/${id}`, { method: "DELETE" });

export const listProducts = async () => (await apiFetch<ApiProduct[]>("/admin/products")).map(toProduct);
export const createProduct = async (body: ProductBody) =>
  toProduct(await apiFetch<ApiProduct>("/admin/products", json("POST", body)));
export const updateProduct = async (id: number, body: ProductBody) =>
  toProduct(await apiFetch<ApiProduct>(`/admin/products/${id}`, json("PUT", body)));

export async function uploadImage(productId: number, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ id: number; url: string }>(`/admin/products/${productId}/images`, { method: "POST", body: form });
}
export const deleteImage = (productId: number, imageId: number) =>
  apiFetch<void>(`/admin/products/${productId}/images/${imageId}`, { method: "DELETE" });

export const listDayLimits = (productId: number) => apiFetch<DayLimit[]>(`/admin/products/${productId}/days`);
export const setDayLimit = (productId: number, date: string, limit: number) =>
  apiFetch<DayLimit>(`/admin/products/${productId}/days/${date}`, json("PUT", { limit }));
export const deleteDayLimit = (productId: number, date: string) =>
  apiFetch<void>(`/admin/products/${productId}/days/${date}`, { method: "DELETE" });
