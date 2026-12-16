import { Alert, Button, Card, Typography } from "antd";
import type { ReactNode } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import type { TopProduct } from "../api/reports";

/** Một ô số liệu, đặt tên để trình đọc màn hình nhảy tới được. */
export function Figure({ title, value, note }: { title: string; value?: ReactNode; note?: ReactNode }) {
  return (
    <section aria-label={title} style={{ height: "100%" }}>
      <Card size="small" title={title} style={{ height: "100%" }}>
        {value !== undefined && <div style={{ fontSize: 24, fontWeight: 600 }}>{value}</div>}
        {note && <Typography.Text type="secondary">{note}</Typography.Text>}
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
