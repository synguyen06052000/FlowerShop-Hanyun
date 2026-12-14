import { useQuery } from "@tanstack/react-query";
import { getProduct, listCategories, listProducts } from "./api";

export const useProducts = () => useQuery({ queryKey: ["products"], queryFn: listProducts });

export const useProduct = (slug: string) =>
  useQuery({ queryKey: ["products", slug], queryFn: () => getProduct(slug) });

export const useCategories = () => useQuery({ queryKey: ["categories"], queryFn: listCategories });
