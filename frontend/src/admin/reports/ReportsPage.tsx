import { useQuery } from "@tanstack/react-query";
import { Col, Input, Radio, Row, Space, Spin, Table, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { getSummary, getTopProducts, type Granularity, type Summary } from "../api/reports";
import { dmy } from "../format";
import BarChart from "./BarChart";
import { Figure, LoadError, Panel, TopList } from "./parts";

const KINDS: { label: string; value: Granularity }[] = [
  { label: "Theo ngày", value: "day" },
  { label: "Theo tháng", value: "month" },
  { label: "Theo năm", value: "year" },
];
const INPUT_TYPE: Record<Granularity, string> = { day: "date", month: "month", year: "number" };

/** Ô chọn kỳ → ngày gửi server: tháng và năm lấy trọn kỳ để kỳ đầu và cuối không bị cắt. */
function toDate(granularity: Granularity, value: string, edge: "from" | "to"): string {
  if (granularity === "day") return value;
  if (granularity === "year") {
    if (!/^\d{4}$/.test(value)) return "";
    return edge === "from" ? `${value}-01-01` : `${value}-12-31`;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return "";
  if (edge === "from") return `${value}-01`;
  // Ngày 0 của tháng sau là ngày cuối của tháng này.
  const last = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate();
  return `${value}-${last}`;
}

/** "2099-02-10" → "10/02/2099", "2099-02" → "02/2099". */
const periodLabel = (period: string): string => dmy(period);
const columnLabel = (period: string): string => (period.length === 10 ? dmy(period).slice(0, 5) : dmy(period));

function Content({ data }: { data: Summary }) {
  const top = useQuery({
    queryKey: ["admin", "report", "top", data.from, data.to],
    queryFn: () => getTopProducts({ from: data.from, to: data.to }),
  });
  const { totals, receivable } = data;
  const figures = [
    { title: "Doanh thu ghi nhận", value: formatVnd(totals.revenue), note: "Đơn đã hoàn thành, theo ngày giao" },
    { title: "Đơn hoàn thành", value: totals.ordersDone },
    {
      title: "Dòng tiền ròng",
      value: formatVnd(totals.netCashflow),
      note: `Thu ${formatVnd(totals.paid)} • Hoàn ${formatVnd(totals.refunded)}`,
    },
    { title: "Còn phải thu", value: formatVnd(receivable.outstanding), note: "Tại thời điểm xem" },
    ...(receivable.refundDue > 0
      ? [{ title: "Cần hoàn", value: formatVnd(receivable.refundDue), note: "Đơn đã hủy còn giữ tiền" }]
      : []),
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Typography.Text type="secondary">
        Từ {dmy(data.from)} đến {dmy(data.to)}
      </Typography.Text>
      <Row gutter={[12, 12]}>
        {figures.map((f) => (
          <Col key={f.title} xs={24} sm={12} xl={6}>
            <Figure {...f} />
          </Col>
        ))}
      </Row>
      <Panel title="Biểu đồ doanh thu">
        <BarChart label="Biểu đồ doanh thu" data={data.rows.map((r) => ({ label: columnLabel(r.period), value: r.revenue }))} />
      </Panel>
      <Row gutter={[12, 12]}>
        <Col xs={24} xl={16}>
          <Panel title="Đối chiếu theo kỳ">
            <Table
              size="small"
              rowKey="period"
              scroll={{ x: "max-content" }}
              pagination={{ pageSize: 31, hideOnSinglePage: true, showSizeChanger: false }}
              dataSource={[...data.rows].reverse()}
              columns={[
                { title: "Kỳ", render: (_, r) => periodLabel(r.period) },
                { title: "Đơn hoàn thành", dataIndex: "ordersDone" },
                { title: "Doanh thu (ngày giao)", render: (_, r) => formatVnd(r.revenue) },
                { title: "Đã thu (ngày ghi sổ)", render: (_, r) => formatVnd(r.paid) },
                { title: "Đã hoàn (ngày ghi sổ)", render: (_, r) => formatVnd(r.refunded) },
              ]}
            />
          </Panel>
        </Col>
        <Col xs={24} xl={8}>
          <Panel title="Sản phẩm bán chạy">
            {top.isError && <LoadError error={top.error} retry={() => void top.refetch()} />}
            {top.data && <TopList items={top.data.items} empty="Không có đơn nào trong khoảng này." />}
            {top.isPending && <Spin />}
          </Panel>
        </Col>
      </Row>
    </Space>
  );
}

export default function ReportsPage() {
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const range = { granularity, from: toDate(granularity, from, "from"), to: toDate(granularity, to, "to") };
  const report = useQuery({ queryKey: ["admin", "report", range], queryFn: () => getSummary(range) });

  const changeKind = (next: Granularity) => {
    setGranularity(next);
    // Ô ngày, tháng, năm không đọc được giá trị của nhau.
    setFrom("");
    setTo("");
  };
  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div>
      <label htmlFor={id} style={{ display: "block" }}>
        {label}
      </label>
      <Input id={id} type={INPUT_TYPE[granularity]} value={value} onChange={(e) => set(e.target.value)} />
    </div>
  );

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Typography.Title level={1} style={{ margin: 0 }}>
        Báo cáo
      </Typography.Title>
      <Space wrap align="end">
        <Radio.Group optionType="button" value={granularity} options={KINDS} onChange={(e) => changeKind(e.target.value)} />
        {field("report-from", "Từ", from, setFrom)}
        {field("report-to", "Đến", to, setTo)}
      </Space>
      {report.isError && <LoadError error={report.error} retry={() => void report.refetch()} />}
      {report.isPending && <Spin />}
      {report.data && <Content data={report.data} />}
    </Space>
  );
}
