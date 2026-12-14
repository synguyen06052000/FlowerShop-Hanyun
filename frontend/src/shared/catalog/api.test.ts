import { getFullDates } from "@/shared/shop/api";
import { shopTime } from "@/shared/time/shopTime";
import { installFakeApi } from "@/test/fakeApi";
import { getDailyLimits, getProduct, listCategories, listProducts, PLACEHOLDER_IMAGE } from "./api";

afterEach(() => vi.useRealTimers());

const row = {
  id: 7,
  slug: "bo-moi",
  name: "Bó Mới",
  categories: ["sinh-nhat"],
  flowers: "Hồng",
  description: "",
  images: [] as string[],
  sizes: [{ id: "vua", name: "Size Vừa", price: 500000, note: "" }],
  created_at: "2026-12-15T01:00:00Z",
  sold_count: 3,
  daily_limit: 4,
};
const respond = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

test("the third day from today (Vietnam time) is full", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(shopTime("2026-12-14 14:05").toDate());
  expect(await getFullDates()).toEqual(["2026-12-17"]);
});

test("maps the API product to the shape the screens use", async () => {
  respond([row]);
  const [product] = await listProducts();
  expect(product).toEqual({
    id: "7",
    slug: "bo-moi",
    name: "Bó Mới",
    categories: ["sinh-nhat"],
    flowers: "Hồng",
    description: "",
    images: [PLACEHOLDER_IMAGE],
    sizes: row.sizes,
    createdAt: "2026-12-15T01:00:00Z",
    soldCount: 3,
    dailyLimit: 4,
  });
});

test("keeps the images the shop uploaded", async () => {
  respond({ ...row, images: ["http://localhost:8000/media/products/a.jpg"] });
  expect((await getProduct("bo-moi"))?.images).toEqual(["http://localhost:8000/media/products/a.jpg"]);
});

test("the placeholder image ships with the site", () => {
  const files = Object.keys(import.meta.glob("/public/images/*")).map((path) => path.replace("/public", ""));
  expect(files).toContain(PLACEHOLDER_IMAGE);
});

test("unknown product is null, other failures are errors", async () => {
  expect(await getProduct("khong-co")).toBeNull();
  respond({ detail: "hỏng" }, 500);
  await expect(getProduct("bo-moi")).rejects.toThrow("500");
  await expect(listProducts()).rejects.toThrow("500");
});

test("reads categories and the limits of one day", async () => {
  installFakeApi({ limits: { "tulip-phan-ha-lan": 1 } });
  expect((await listCategories())[0]).toEqual({ slug: "sinh-nhat", name: "Sinh nhật" });
  const limits = await getDailyLimits("2026-12-20");
  expect(limits["tulip-phan-ha-lan"]).toBe(1);
  expect(limits["mau-don-hong-ecuador"]).toBe(2);
});
