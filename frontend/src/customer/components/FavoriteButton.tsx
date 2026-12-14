import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavorites } from "@/shared/favorites/useFavorites";

export default function FavoriteButton({ productId, className }: { productId: string; className?: string }) {
  const { ids, toggle } = useFavorites();
  const liked = ids.includes(productId);
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={liked ? "Bỏ yêu thích" : "Lưu vào yêu thích"}
      onClick={() => toggle(productId)}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-link hover:bg-muted",
        className,
      )}
    >
      <Heart className={cn("size-4", liked && "fill-current")} aria-hidden />
    </button>
  );
}
