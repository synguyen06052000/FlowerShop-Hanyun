import { formatVnd } from "@/shared/format";
import { compactVnd } from "../format";

type Props = { label: string; data: { label: string; value: number }[] };

export default function BarChart({ label, data }: Props) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul aria-label={label} style={{ display: "flex", gap: 8, margin: 0, padding: 0, listStyle: "none", overflowX: "auto" }}>
      {data.map((d, i) => (
        // Nhãn ngày/tháng có thể trùng khi khoảng vắt qua năm.
        <li key={i} title={`${d.label}: ${formatVnd(d.value)}`} style={{ flex: "1 0 44px", textAlign: "center", fontSize: 12 }}>
          <div>{compactVnd(d.value)}</div>
          <div style={{ display: "flex", alignItems: "flex-end", height: 140 }}>
            <div
              data-bar
              style={{
                width: "min(36px, 100%)",
                margin: "0 auto",
                height: `${(d.value / max) * 100}%`,
                background: d.value === max ? "#B77C91" : "#F0D2DC",
                borderRadius: "6px 6px 0 0",
              }}
            />
          </div>
          <div>{d.label}</div>
        </li>
      ))}
    </ul>
  );
}
