import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Input, Radio, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import { listOrders, STATUS_LABEL, type AdminOrder } from "../api/orders";
import { PAYMENT_LABEL } from "../api/payments";
import { dmy } from "../format";
import OrderDrawer from "./OrderDrawer";

const PAGE = 20;

export default function OrdersPage() {
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  // Lấy dư một dòng để biết còn trang sau.
  const orders = useQuery({
    queryKey: ["admin", "orders", { date, status, page }],
    queryFn: () => listOrders({ date, status }, PAGE + 1, page * PAGE),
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
      <Space wrap align="end">
        <div>
          <label htmlFor="filter-date" style={{ display: "block" }}>
            Ngày giao
          </label>
          <Input id="filter-date" type="date" value={date} onChange={(e) => filter(() => setDate(e.target.value))} />
        </div>
        <Radio.Group
          optionType="button"
          value={status}
          onChange={(e) => filter(() => setStatus(e.target.value))}
          options={[{ label: "Tất cả", value: "" }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ label, value }))]}
        />
      </Space>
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
              <Button type="link" style={{ padding: 0 }} onClick={() => setSelected(order)}>
                {code}
              </Button>
            ),
          },
          { title: "Giao lúc", render: (_, o: AdminOrder) => `${dmy(o.delivery.date)} ${o.delivery.time}` },
          { title: "Người nhận", render: (_, o: AdminOrder) => o.delivery.name },
          { title: "Tổng", render: (_, o: AdminOrder) => formatVnd(o.totals.total) },
          { title: "Trạng thái", render: (_, o: AdminOrder) => <Tag>{STATUS_LABEL[o.status]}</Tag> },
          {
            title: "Thanh toán",
            render: (_, o: AdminOrder) => (
              <Space size={4} wrap>
                <Tag>{PAYMENT_LABEL[o.payment.status] ?? o.payment.status}</Tag>
                {o.payment.refundDue > 0 && <Tag color="red">{`Cần hoàn ${formatVnd(o.payment.refundDue)}`}</Tag>}
              </Space>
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
