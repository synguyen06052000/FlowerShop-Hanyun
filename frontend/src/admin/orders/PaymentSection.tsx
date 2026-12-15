import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Space, Table, Tag, Typography } from "antd";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import type { AdminOrder } from "../api/orders";
import { getLedger, PAYMENT_LABEL, type PaymentEntry } from "../api/payments";
import { stamp } from "../format";

const METHOD: Record<string, string> = { chuyen_khoan: "Chuyển khoản", tien_mat: "Tiền mặt" };
const KIND: Record<string, string> = { thu: "Thu", hoan: "Hoàn" };

type Props = { order: AdminOrder; onOrderChange: (order: AdminOrder) => void };

export default function PaymentSection({ order }: Props) {
  const ledger = useQuery({ queryKey: ["admin", "payments", order.id], queryFn: () => getLedger(order.id) });

  return (
    <section aria-label="Sổ thanh toán">
      <Typography.Title level={2} style={{ fontSize: 16 }}>
        Sổ thanh toán
      </Typography.Title>
      {ledger.isError && (
        <Alert
          type="error"
          showIcon
          title={describeError(ledger.error)}
          action={<Button onClick={() => void ledger.refetch()}>Thử lại</Button>}
        />
      )}
      {ledger.data && (
        <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
          <Descriptions
            column={2}
            size="small"
            bordered
            title={<Tag>{PAYMENT_LABEL[ledger.data.summary.status] ?? ledger.data.summary.status}</Tag>}
            items={[
              { key: "total", label: "Tổng", children: formatVnd(ledger.data.summary.total) },
              { key: "paid", label: "Đã thu", children: formatVnd(ledger.data.summary.paid) },
              { key: "refunded", label: "Đã hoàn", children: formatVnd(ledger.data.summary.refunded) },
              { key: "outstanding", label: "Còn phải thu", children: formatVnd(ledger.data.summary.outstanding) },
            ]}
          />
          {ledger.data.summary.refundDue > 0 && (
            <Alert
              type="warning"
              showIcon
              title={`Đơn đã hủy, cần hoàn ${formatVnd(ledger.data.summary.refundDue)} cho khách`}
            />
          )}
          <Table<PaymentEntry>
            size="small"
            pagination={false}
            rowKey="id"
            dataSource={ledger.data.entries}
            locale={{ emptyText: "Chưa có khoản nào" }}
            columns={[
              { title: "Lúc", dataIndex: "recordedAt", render: stamp },
              { title: "Loại", dataIndex: "kind", render: (kind: string) => KIND[kind] ?? kind },
              { title: "Số tiền", dataIndex: "amount", render: formatVnd },
              { title: "Hình thức", dataIndex: "method", render: (m: string) => METHOD[m] ?? m },
              { title: "Ghi chú", dataIndex: "note" },
            ]}
          />
        </Space>
      )}
    </section>
  );
}
