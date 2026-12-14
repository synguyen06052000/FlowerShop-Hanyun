import { useQuery } from "@tanstack/react-query";
import { getFullDates, getShopConfig } from "./api";

export const useShopConfig = () => useQuery({ queryKey: ["shop", "config"], queryFn: getShopConfig });

export const useFullDates = () => useQuery({ queryKey: ["shop", "full-dates"], queryFn: getFullDates });
