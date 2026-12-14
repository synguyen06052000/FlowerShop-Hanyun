import type { Product } from "@/shared/catalog/types";
import { CATEGORIES, PRODUCTS } from "./mockCatalog";

type Options = {
  products?: Product[];
  /** giới hạn riêng của ngày được hỏi, ghi đè lên mặc định */
  limits?: Record<string, number>;
  /** đường dẫn chứa chuỗi này trả 500 */
  failing?: string;
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const toApi = ({ createdAt, soldCount, dailyLimit, ...product }: Product) => ({
  ...product,
  created_at: createdAt,
  sold_count: soldCount,
  daily_limit: dailyLimit,
});

/** Thay fetch bằng một API sản phẩm giả, cùng dạng với backend. */
export function installFakeApi({ products = PRODUCTS, limits = {}, failing }: Options = {}) {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname;
    if (failing && path.includes(failing)) return json({ detail: "lỗi giả" }, 500);
    if (path === "/catalog/categories") return json(CATEGORIES);
    if (path === "/catalog/products") return json(products.map(toApi));

    const day = /^\/catalog\/days\/([\d-]+)\/limits$/.exec(path);
    if (day) {
      const defaults = Object.fromEntries(products.map((p) => [p.id, p.dailyLimit]));
      return json({ date: day[1], limits: { ...defaults, ...limits } });
    }

    const slug = /^\/catalog\/products\/(.+)$/.exec(path);
    const found = slug && products.find((p) => p.slug === decodeURIComponent(slug[1]));
    return found ? json(toApi(found)) : json({ detail: "Không tìm thấy" }, 404);
  });
}
