import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Input, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import { listOrders, STATUS_LABEL, type AdminOrder } from "../api/orders";
import { PAYMENT_LABEL } from "../api/payments";
import { dmy } from "../format";
import OrderDrawer from "./OrderDrawer";
import { PAYMENT_COLOR, STATUS_COLOR } from "./colors";

const PAGE = 20;

const SELECT_STYLE = {
  height: 32,
  width: "100%",
  padding: "0 8px",
  border: "1px solid #D9A8B9",
  borderRadius: 4,
  background: "#fff",
  color: "inherit",
} as const;

function Filter({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Record<string, string>;
}) {
  return (
    <select aria-label={label} style={SELECT_STYLE} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{`${label}: Tất cả`}</option>
      {Object.entries(options).map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  );
}

export default function OrdersPage() {
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  // Lấy dư một dòng để biết còn trang sau.
  const orders = useQuery({
    queryKey: ["admin", "orders", { date, status, paymentStatus, q, page }],
    queryFn: () => listOrders({ date, status, paymentStatus, q }, PAGE + 1, page * PAGE),
    // Giữ bảng cũ trong lúc gõ tìm kiếm để màn không nhấp nháy.
    placeholderData: (previous) => previous,
  });
  const rows = orders.data?.slice(0, PAGE) ?? [];
  const filter = (apply: () => void) => {
    apply();
    setPage(0);
  };

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Typography.Title level={1} style={{ margin: 0 }}>
        Đơn hàng
      </Typography.Title>
      <Card styles={{ body: { padding: 12, display: "flex", flexWrap: "wrap", gap: 12 } }}>
        <Input
          aria-label="Tìm đơn"
          placeholder="Tìm mã đơn, tên, SĐT hoặc email..."
          maxLength={100}
          style={{ flex: "2 1 260px" }}
          value={q}
          onChange={(e) => filter(() => setQ(e.target.value))}
        />
        <Input
          aria-label="Ngày giao"
          type="date"
          style={{ flex: "1 1 150px" }}
          value={date}
          onChange={(e) => filter(() => setDate(e.target.value))}
        />
        <div style={{ flex: "1 1 200px" }}>
          <Filter label="Trạng thái đơn" value={status} options={STATUS_LABEL} onChange={(v) => filter(() => setStatus(v))} />
        </div>
        <div style={{ flex: "1 1 200px" }}>
          <Filter label="Thanh toán" value={paymentStatus} options={PAYMENT_LABEL} onChange={(v) => filter(() => setPaymentStatus(v))} />
        </div>
      </Card>
      {orders.isError && (
        <Alert
          type="error"
          showIcon
          title={describeError(orders.error)}
          action={<Button onClick={() => void orders.refetch()}>Thử lại</Button>}
        />
      )}
      <Table
        loading={orders.isPending}
        rowKey="id"
        dataSource={rows}
        pagination={false}
        scroll={{ x: "max-content" }}
        columns={[
          {
            title: "Mã đơn",
            dataIndex: "code",
            render: (code: string, order: AdminOrder) => (
              <Button type="link" style={{ padding: 0, fontFamily: "'Source Code Pro', monospace" }} onClick={() => setSelected(order)}>
                {code}
              </Button>
            ),
          },
          {
            title: "Khách đặt & Email",
            render: (_, o: AdminOrder) => (
              <>
                <div>{`${o.orderer.name} • ${o.orderer.phone}`}</div>
                <Typography.Text type="secondary">{o.orderer.email}</Typography.Text>
              </>
            ),
          },
          { title: "Ngày giờ giao", render: (_, o: AdminOrder) => `${dmy(o.delivery.date)} ${o.delivery.time}` },
          { title: "Tổng đơn", align: "right", render: (_, o: AdminOrder) => formatVnd(o.totals.total) },
          {
            title: "Thanh toán",
            render: (_, o: AdminOrder) => (
              <Space size={4} wrap>
                <Tag color={PAYMENT_COLOR[o.payment.status]}>{PAYMENT_LABEL[o.payment.status] ?? o.payment.status}</Tag>
                {o.payment.refundDue > 0 && <Tag color="error">{`Cần hoàn ${formatVnd(o.payment.refundDue)}`}</Tag>}
              </Space>
            ),
          },
          { title: "Trạng thái", render: (_, o: AdminOrder) => <Tag color={STATUS_COLOR[o.status]}>{STATUS_LABEL[o.status]}</Tag> },
          {
            title: "Thao tác",
            align: "right",
            render: (_, o: AdminOrder) => (
              <Button type="link" style={{ padding: 0 }} onClick={() => setSelected(o)}>
                Chi tiết
              </Button>
            ),
          },
        ]}
      />
      <Space>
        <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
          Trước
        </Button>
        <Button disabled={(orders.data?.length ?? 0) <= PAGE} onClick={() => setPage(page + 1)}>
          Sau
        </Button>
      </Space>
      {selected && <OrderDrawer order={selected} onClose={() => setSelected(null)} onChange={setSelected} />}
    </Space>
  );
}
