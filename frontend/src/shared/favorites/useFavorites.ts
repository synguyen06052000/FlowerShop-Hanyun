import { useSyncExternalStore } from "react";
import { createStore } from "@/shared/storage";
import { GUEST_FAVORITES_KEY } from "./guestFavorites";

const store = createStore(
  GUEST_FAVORITES_KEY,
  () => localStorage,
  (raw) => (Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string") : []),
);

export function useFavorites() {
  const ids = useSyncExternalStore(store.subscribe, store.get);
  const toggle = (id: string) => {
    const current = store.get();
    store.set(current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  return { ids, toggle };
}
