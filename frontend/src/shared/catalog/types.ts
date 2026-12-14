export type Category = { slug: string; name: string };

export type Size = { id: "nho" | "vua" | "lon"; name: string; price: number; note: string };

export type Product = {
  id: string;
  slug: string;
  name: string;
  /** slug của danh mục */
  categories: string[];
  flowers: string;
  description: string;
  images: string[];
  sizes: Size[];
  createdAt: string;
  soldCount: number;
  /** số bó tối đa nhận trong một ngày */
  dailyLimit: number;
};
