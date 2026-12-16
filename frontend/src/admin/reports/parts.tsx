import { Alert, Button, Card, Typography } from "antd";
import type { ReactNode } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import type { TopProduct } from "../api/reports";

/** Một ô số liệu, đặt tên để trình đọc màn hình nhảy tới được. */
type FigureProps = { title: string; value?: ReactNode; note?: ReactNode; color?: string };

export function Figure({ title, value, note, color }: FigureProps) {
  return (
    <section aria-label={title} style={{ height: "100%" }}>
      <Card style={{ height: "100%" }} styles={{ body: { padding: 16 } }}>
        <div style={{ fontSize: 12, color: "#7D6870" }}>{title}</div>
        {value !== undefined && (
          <div style={{ fontFamily: "'Source Code Pro', monospace", fontSize: 20, fontWeight: 600, margin: "4px 0", color }}>{value}</div>
        )}
        {note && <div style={{ fontSize: 12, color: "#7D6870" }}>{note}</div>}
      </Card>
    </section>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <Card size="small" title={title}>
        {children}
      </Card>
    </section>
  );
}

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return <Alert type="error" showIcon title={describeError(error)} action={<Button onClick={retry}>Thử lại</Button>} />;
}

export function TopList({ items, empty }: { items: TopProduct[]; empty: string }) {
  if (items.length === 0) return <Typography.Text type="secondary">{empty}</Typography.Text>;
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
      {items.map((item) => (
        <li key={item.productId} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0" }}>
          <div>
            <div>{item.name}</div>
            <Typography.Text type="secondary">
              {`${item.qty} bó${item.share === undefined ? "" : ` • ${Math.round(item.share * 100)}% tổng số lượng`}`}
            </Typography.Text>
          </div>
          <div style={{ whiteSpace: "nowrap" }}>{formatVnd(item.revenue)}</div>
        </li>
      ))}
    </ul>
  );
}
