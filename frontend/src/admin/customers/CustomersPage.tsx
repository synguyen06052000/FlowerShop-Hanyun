import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Col, Input, Row, Space, Spin, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { listCustomers, type Customer } from "../api/customers";
import { describeError } from "../api/errors";
import { listCustomerOrders, STATUS_LABEL, type AdminOrder } from "../api/orders";
import { PAYMENT_LABEL } from "../api/payments";
import { dmy } from "../format";
import OrderDrawer from "../orders/OrderDrawer";

const PAGE = 20;
const MONO = { fontFamily: "'Source Code Pro', monospace" } as const;
const MUTED = { fontSize: 12, color: "#7D6870" };

/** Đơn đã xong hoặc đã hủy thì ghi trạng thái; đơn đang chạy thì ghi tình hình thanh toán. */
const stateOf = (order: AdminOrder): string =>
  order.status === "hoan_thanh" || order.status === "da_huy"
    ? STATUS_LABEL[order.status]
    : (PAYMENT_LABEL[order.payment.status] ?? order.payment.status);

function History({ customer }: { customer: Customer }) {
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const orders = useQuery({
    queryKey: ["admin", "orders", "customer", customer.email],
    queryFn: () => listCustomerOrders(customer.email),
  });

  return (
    <section aria-label="Đơn của khách">
      <Card size="small">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, borderBottom: "1px solid #D9A8B9", paddingBottom: 8 }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 16 }}>{customer.name}</div>
            <div style={MUTED}>{`${customer.phone} • ${customer.email}`}</div>
          </div>
          <Tag color="success" style={{ height: "fit-content", margin: 0 }}>{`${customer.orderCount} đơn`}</Tag>
        </div>
        {orders.isError && (
          <Alert type="error" showIcon title={describeError(orders.error)} action={<Button onClick={() => void orders.refetch()}>Thử lại</Button>} />
        )}
        {orders.isPending && <Spin />}
        {orders.data?.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setSelected(o)}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%", padding: "8px 0", border: 0, borderBottom: "1px solid #EBD3DC", background: "none", textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" }}
          >
            <span>
              <span style={{ display: "block", ...MONO }}>{o.code}</span>
              <span style={{ display: "block", ...MUTED }}>{`${dmy(o.delivery.date)} • ${stateOf(o)}`}</span>
            </span>
            <span style={MONO}>{formatVnd(o.totals.total)}</span>
          </button>
        ))}
      </Card>
      {selected && <OrderDrawer order={selected} onClose={() => setSelected(null)} onChange={setSelected} />}
    </section>
  );
}

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState("");
  // Lấy dư một dòng để biết còn trang sau.
  const customers = useQuery({
    queryKey: ["admin", "customers", { q, page }],
    queryFn: () => listCustomers(q, PAGE + 1, page * PAGE),
    placeholderData: (previous) => previous,
  });
  const rows = customers.data?.slice(0, PAGE) ?? [];
  const current = rows.find((c) => c.email === picked) ?? rows[0];

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <Typography.Title level={1} style={{ margin: 0 }}>
          Khách hàng &amp; Lịch sử đặt hoa
        </Typography.Title>
        <Input
          aria-label="Tìm khách"
          placeholder="Tìm tên, SĐT hoặc email khách..."
          maxLength={100}
          style={{ width: 288 }}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
        />
      </div>
      {customers.isError && (
        <Alert type="error" showIcon title={describeError(customers.error)} action={<Button onClick={() => void customers.refetch()}>Thử lại</Button>} />
      )}
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={15}>
          <Table
            size="small"
            loading={customers.isPending}
            rowKey="email"
            dataSource={rows}
            pagination={false}
            scroll={{ x: 480 }}
            locale={{ emptyText: "Không tìm thấy khách nào." }}
            onRow={(c: Customer) => ({
              onClick: () => setPicked(c.email),
              style: { cursor: "pointer", background: c.email === current?.email ? "#FFF0F5" : undefined },
            })}
            columns={[
              {
                title: "Khách hàng",
                render: (_, c: Customer) => (
                  <>
                    <Button type="link" style={{ padding: 0, height: "auto", fontWeight: 600 }} onClick={() => setPicked(c.email)}>
                      {c.name}
                    </Button>
                    <div style={MUTED}>{`${c.phone} • ${c.email}`}</div>
                  </>
                ),
              },
              { title: "Loại", render: (_, c: Customer) => (c.isMember ? "Thành viên" : "Vãng lai") },
              { title: "Số đơn", align: "right", dataIndex: "orderCount" },
              { title: "Tổng chi tiêu", align: "right", render: (_, c: Customer) => <span style={MONO}>{formatVnd(c.totalSpent)}</span> },
            ]}
          />
          <Space style={{ marginTop: 12 }}>
            <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
              Trước
            </Button>
            <Button disabled={(customers.data?.length ?? 0) <= PAGE} onClick={() => setPage(page + 1)}>
              Sau
            </Button>
          </Space>
        </Col>
        <Col xs={24} xl={9}>
          {current && <History key={current.email} customer={current} />}
        </Col>
      </Row>
    </Space>
  );
}
