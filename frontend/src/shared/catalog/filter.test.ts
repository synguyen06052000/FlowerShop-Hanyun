import { applyFilter, minPrice, parseFilter, type CatalogFilter } from "./filter";
import { PRODUCTS } from "@/test/mockCatalog";

const base: CatalogFilter = { q: "", category: null, price: "all", sort: "bestseller" };
const slugs = (change: Partial<CatalogFilter>) => applyFilter(PRODUCTS, { ...base, ...change }).map((p) => p.slug);

test("search by name ignores accents", () => {
  expect(slugs({ q: "tulip" })).toEqual(["tulip-phan-ha-lan"]);
  expect(slugs({ q: "cam tu cau" })).toEqual(["cam-tu-cau-suong-mai"]);
});

test("price ranges use the smallest size price", () => {
  expect(minPrice(PRODUCTS[0])).toBe(480_000);
  expect(slugs({ price: "under600" })).toEqual(["hong-pastel-ban-mai", "tulip-phan-ha-lan", "cam-tu-cau-suong-mai"]);
  expect(slugs({ price: "600to900" })).toEqual(["mau-don-nang-tho", "hong-kem-binh-minh"]);
  expect(slugs({ price: "over900" })).toEqual(["mau-don-hong-ecuador"]);
});

test("sorting and category", () => {
  expect(slugs({ sort: "price-asc" })[0]).toBe("hong-pastel-ban-mai");
  expect(slugs({ sort: "price-desc" })[0]).toBe("mau-don-hong-ecuador");
  expect(slugs({ sort: "newest" })[0]).toBe("mau-don-hong-ecuador");
  expect(slugs({ category: "cao-cap" })).toHaveLength(2);
});

test("unknown URL values fall back to the defaults", () => {
  expect(parseFilter(new URLSearchParams("gia=xyz&sap-xep=abc"))).toEqual(base);
  expect(parseFilter(new URLSearchParams("q=a&danh-muc=ky-niem&gia=over900&sap-xep=newest"))).toEqual({
    q: "a",
    category: "ky-niem",
    price: "over900",
    sort: "newest",
  });
});
