import type { Category, Product, Size } from "@/shared/catalog/types";

// Dữ liệu mẫu cho test; API giả trong fakeApi.ts trả về bộ này.
export const CATEGORIES: Category[] = [
  { slug: "sinh-nhat", name: "Sinh nhật" },
  { slug: "ky-niem", name: "Kỷ niệm" },
  { slug: "tot-nghiep", name: "Tốt nghiệp" },
  { slug: "cam-on", name: "Cảm ơn" },
  { slug: "cao-cap", name: "Cao cấp" },
];

const sizes = (small: number, medium: number, large: number): Size[] => [
  { id: "nho", name: "Size Nhỏ", price: small, note: "15 cành • Cao ~40cm" },
  { id: "vua", name: "Size Vừa", price: medium, note: "25 cành • Cao ~50cm" },
  { id: "lon", name: "Size Lớn", price: large, note: "38 cành • Cao ~62cm" },
];

const img = (name: string) => `/images/${name}.jpg`;

type Seed = Omit<Product, "id" | "createdAt" | "soldCount" | "dailyLimit"> & { dailyLimit?: number };

const SEEDS: Seed[] = [
  {
    slug: "hong-pastel-ban-mai",
    name: "Bó Hồng Pastel Ban Mai",
    categories: ["sinh-nhat", "ky-niem"],
    flowers: "Hoa hồng Ecuador phấn, Mao lương trắng kem, Lá khuynh diệp bạc",
    description:
      "Phối hợp hoa hồng Ecuador tông phấn dịu, mao lương trắng kem và lá khuynh diệp bạc, gói giấy lụa mịn tông trắng ấm kèm nơ ruy băng lụa.",
    images: [img("bouquet_rose_sunrise"), img("bouquet_detail_closeup"), img("hero_pastel_peony")],
    sizes: sizes(480_000, 650_000, 920_000),
  },
  {
    slug: "tulip-phan-ha-lan",
    name: "Bó Tulip Phấn Hà Lan",
    categories: ["ky-niem", "cam-on"],
    flowers: "Tulip phấn Hà Lan, Lá khuynh diệp",
    description: "Tulip tông phấn nhập Hà Lan, bó dáng tự nhiên với giấy kraft kem và nơ lụa.",
    images: [img("bouquet_tulip_blush")],
    sizes: sizes(520_000, 720_000, 980_000),
  },
  {
    slug: "cam-tu-cau-suong-mai",
    name: "Bó Cẩm Tú Cầu Sương Mai",
    categories: ["tot-nghiep", "sinh-nhat"],
    flowers: "Cẩm tú cầu xanh lam, Hoa baby trắng",
    description: "Cẩm tú cầu xanh sương điểm hoa baby trắng, hợp dịp tốt nghiệp và sinh nhật.",
    images: [img("bouquet_hydrangea_mist")],
    sizes: sizes(590_000, 720_000, 890_000),
  },
  {
    slug: "mau-don-nang-tho",
    name: "Bó Mẫu Đơn Nàng Thơ",
    categories: ["ky-niem", "cao-cap"],
    flowers: "Mẫu đơn hồng phấn, Hoa hồng kem",
    description: "Mẫu đơn nở bung phối hồng kem, gói nhiều lớp giấy lụa cho dịp kỷ niệm.",
    images: [img("hero_pastel_peony")],
    sizes: sizes(890_000, 1_150_000, 1_490_000),
  },
  {
    slug: "hong-kem-binh-minh",
    name: "Bó Hồng Kem Bình Minh",
    categories: ["sinh-nhat", "cam-on"],
    flowers: "Hoa hồng kem, Mao lương, Lá bạc",
    description: "Hồng kem ấm áp phối mao lương, một lời cảm ơn nhẹ nhàng.",
    images: [img("bouquet_detail_closeup")],
    sizes: sizes(680_000, 850_000, 1_100_000),
  },
  {
    slug: "mau-don-hong-ecuador",
    name: "Bó Mẫu Đơn & Hồng Ecuador",
    categories: ["cao-cap", "ky-niem"],
    flowers: "Mẫu đơn, Hoa hồng Ecuador",
    description: "Dòng cao cấp với mẫu đơn và hồng Ecuador bông lớn, số lượng nhận mỗi ngày có hạn.",
    images: [img("hero_pastel_peony"), img("bouquet_rose_sunrise")],
    sizes: sizes(1_250_000, 1_650_000, 2_150_000),
    dailyLimit: 2,
  },
];

// Thứ tự trong bảng: bán chạy giảm dần, ngày tạo tăng dần.
export const PRODUCTS: Product[] = SEEDS.map((seed, index) => ({
  ...seed,
  id: String(index + 1),
  createdAt: `2026-0${index + 1}-01`,
  soldCount: (SEEDS.length - index) * 10,
  dailyLimit: seed.dailyLimit ?? 5,
}));
