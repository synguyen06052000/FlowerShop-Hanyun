import { getFullDates } from "@/shared/shop/api";
import { shopTime } from "@/shared/time/shopTime";
import { getProduct, listCategories, listProducts } from "./api";

afterEach(() => vi.useRealTimers());

test("the third day from today (Vietnam time) is full", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  expect(await getFullDates()).toEqual(["2026-12-17"]);
});

test("unknown product is null", async () => {
  expect(await getProduct("khong-co")).toBeNull();
  expect((await getProduct("tulip-phan-ha-lan"))?.name).toBe("Bó Tulip Phấn Hà Lan");
});

test("every product has 3 ascending sizes, known categories and existing images", async () => {
  const files = Object.keys(import.meta.glob("/public/images/*.jpg")).map((path) => path.replace("/public", ""));
  const categories = (await listCategories()).map((c) => c.slug);
  const products = await listProducts();
  expect(products).toHaveLength(6);
  for (const product of products) {
    const prices = product.sizes.map((size) => size.price);
    expect(prices).toHaveLength(3);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(categories).toEqual(expect.arrayContaining(product.categories));
    expect(files).toEqual(expect.arrayContaining(product.images));
  }
});
