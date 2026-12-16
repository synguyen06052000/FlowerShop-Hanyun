import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Col, Row, Space, Spin, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { shopTime } from "@/shared/time/shopTime";
import { describeError } from "../api/errors";
import { getOrder, STATUS_LABEL, type AdminOrder } from "../api/orders";
import { getDashboard, type Dashboard } from "../api/reports";
import { stamp } from "../format";
import OrderDrawer from "../orders/OrderDrawer";
import BarChart from "./BarChart";
import { Figure, LoadError, Panel, TopList } from "./parts";

function timeLeft(seconds: number): string {
  if (seconds <= 0) return "Quá hạn";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return "Còn dưới 1 phút";
  if (minutes < 60) return `Còn ${minutes} phút`;
  return `Còn ${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

const timeColor = (seconds: number): string => (seconds < 30 * 60 ? "error" : "warning");

function comparedToYesterday({ today, yesterday }: Dashboard["revenue"]): string | undefined {
  if (yesterday === 0) return undefined;
  const change = Math.round(((today - yesterday) / yesterday) * 100);
  return `${change > 0 ? "+" : ""}${change}% so với hôm qua`;
}

function Content({ data, onOpen, opening }: { data: Dashboard; onOpen: (id: number) => void; opening: boolean }) {
  const month = shopTime(data.asOf).format("M");
  const { revenue, cashflowMonth: cash, receivable, openByStatus: open } = data;
  const figures = [
    { title: "Đơn giao hôm nay", value: data.deliveryToday.total, note: `${data.deliveryToday.done} đã hoàn thành` },
    { title: "Chờ xác nhận", value: open.cho_xac_nhan, note: "Cần kiểm tra chuyển khoản" },
    { title: "Đang chuẩn bị", value: open.dang_chuan_bi, note: "Đang cắm & viết thiệp", color: "#426CA8" },
    { title: "Đang giao", value: open.dang_giao, note: "Đang trên đường tới người nhận", color: "#A64F70" },
    { title: "Doanh thu hôm nay", value: formatVnd(revenue.today), note: comparedToYesterday(revenue) },
    { title: `Doanh thu tháng ${month}`, value: formatVnd(revenue.month), note: "Đơn đã hoàn thành, theo ngày giao" },
    {
      title: "Đã thu / Còn phải thu",
      value: formatVnd(cash.paid),
      note: `Còn thu: ${formatVnd(receivable.outstanding)}`,
      color: "#287A50",
    },
    {
      title: "Đã hoàn tiền (tháng)",
      value: formatVnd(cash.refunded),
      note: `${cash.refundCount} giao dịch hoàn tiền${receivable.refundDue > 0 ? ` • Cần hoàn ${formatVnd(receivable.refundDue)}` : ""}`,
      color: "#BA4148",
    },
  ];
  const statuses: [string, number][] = [
    ...Object.entries(open).map(([status, count]): [string, number] => [STATUS_LABEL[status], count]),
    ["Hoàn thành (7 ngày)", data.last7Days.done],
    ["Đã hủy (7 ngày)", data.last7Days.cancelled],
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Space wrap>
        <Typography.Text type="secondary">Số liệu lúc {stamp(data.asOf)}</Typography.Text>
        {data.expiring.length > 0 && <Tag color="error">{`${data.expiring.length} đơn sắp quá hạn thanh toán`}</Tag>}
      </Space>
      <Row gutter={[12, 12]}>
        {figures.map((f) => (
          <Col key={f.title} xs={24} sm={12} xl={6}>
            <Figure {...f} />
          </Col>
        ))}
      </Row>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={16}>
          <Panel title="Doanh thu 7 ngày gần nhất">
            <BarChart
              label="Doanh thu 7 ngày gần nhất"
              data={data.revenue7Days.map((d) => ({ label: shopTime(d.date).format("DD/MM"), value: d.revenue }))}
            />
          </Panel>
        </Col>
        <Col xs={24} xl={8}>
          <Panel title="Đơn theo trạng thái">
            <dl style={{ margin: 0 }}>
              {statuses.map(([label, count]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                  <dt style={{ color: "#7D6870" }}>{label}</dt>
                  <dd style={{ margin: 0 }}>{count}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </Col>
      </Row>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={16}>
          <Panel title="Đơn chưa thanh toán sắp quá hạn">
            {data.expiring.length === 0 ? (
              <Typography.Text type="secondary">Không có đơn nào đang chờ thanh toán.</Typography.Text>
            ) : (
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                scroll={{ x: "max-content" }}
                dataSource={data.expiring}
                columns={[
                  {
                    title: "Mã đơn",
                    render: (_, e) => (
                      <Button type="link" style={{ padding: 0 }} onClick={() => onOpen(e.id)}>
                        {e.code}
                      </Button>
                    ),
                  },
                  { title: "Khách đặt", dataIndex: "ordererName" },
                  { title: "Cần thu", render: (_, e) => formatVnd(e.amountDue) },
                  { title: "Hạn còn lại", render: (_, e) => <Tag color={timeColor(e.secondsLeft)}>{timeLeft(e.secondsLeft)}</Tag> },
                  {
                    title: "Thao tác",
                    render: (_, e) => (
                      <Button size="small" disabled={opening} onClick={() => onOpen(e.id)}>
                        Xác nhận thu
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </Panel>
        </Col>
        <Col xs={24} xl={8}>
          <Panel title={`Bán chạy tháng ${month}`}>
            <TopList items={data.topProducts} empty="Chưa có đơn nào trong tháng này." />
          </Panel>
        </Col>
      </Row>
    </Space>
  );
}

export default function DashboardPage() {
  const client = useQueryClient();
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const dashboard = useQuery({ queryKey: ["admin", "dashboard"], queryFn: getDashboard, refetchInterval: 60_000 });
  const open = useMutation({ mutationFn: getOrder, onSuccess: setSelected });
  const close = () => {
    setSelected(null);
    // Vừa ghi thu hay đổi trạng thái trong ngăn thì các số đã khác.
    void client.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Typography.Title level={1} style={{ margin: 0 }}>
        Dashboard
      </Typography.Title>
      {dashboard.isError && <LoadError error={dashboard.error} retry={() => void dashboard.refetch()} />}
      {open.isError && <Alert type="error" showIcon title={describeError(open.error)} />}
      {dashboard.isPending && <Spin />}
      {dashboard.data && <Content data={dashboard.data} onOpen={(id) => open.mutate(id)} opening={open.isPending} />}
      {selected && <OrderDrawer order={selected} onClose={close} onChange={setSelected} />}
    </Space>
  );
}
