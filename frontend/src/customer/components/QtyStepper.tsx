import { Minus, Plus } from "lucide-react";
import { MAX_QTY } from "@/shared/cart/cart";

type Props = { value: number; onChange: (qty: number) => void; label: string };

const button = "inline-flex size-9 items-center justify-center hover:bg-muted disabled:opacity-40";

export default function QtyStepper({ value, onChange, label }: Props) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-border bg-card">
      <button type="button" aria-label="Giảm số lượng" disabled={value <= 1} onClick={() => onChange(value - 1)} className={`${button} rounded-l-full`}>
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="w-8 text-center font-mono text-sm tabular-nums">{value}</span>
      <button type="button" aria-label="Tăng số lượng" disabled={value >= MAX_QTY} onClick={() => onChange(value + 1)} className={`${button} rounded-r-full`}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
