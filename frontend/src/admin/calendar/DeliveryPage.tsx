import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Segmented, Space, Spin, Tag, Typography } from "antd";
import type { Dayjs } from "dayjs";
import { useState } from "react";
import { getShopConfig } from "@/shared/shop/api";
import { shopTime } from "@/shared/time/shopTime";
import { listDeliveries, type AdminOrder } from "../api/orders";
import { describeError } from "../api/errors";
import OrderDrawer from "../orders/OrderDrawer";
import { atRisk, cardLook, daysBetween, iso, range, summary, type View } from "./schedule";

const BORDER = "1px solid #D9A8B9";
const WEEKDAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
const LEGEND = [
  { label: "Nguy cơ trễ", background: "#FCE4E4" },
  { label: "Chưa chuẩn bị", background: "#FFF0DB" },
  { label: "Đang chuẩn bị", background: "#E6EEFC" },
];
const CELL = { border: BORDER, padding: 6, verticalAlign: "top" } as const;
const PLAIN_BUTTON = { display: "block", width: "100%", textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" } as const;

/** Đơn đã hủy không còn trong lịch giao. */
const useDeliveries = (from: string, to: string) =>
  useQuery({
    queryKey: ["admin", "orders", "calendar", from, to],
    queryFn: async () => (await listDeliveries(from, to)).filter((o) => o.status !== "da_huy"),
  });

function OrderCard({ order, now, onOpen }: { order: AdminOrder; now: Dayjs; onOpen: (order: AdminOrder) => void }) {
  const look = cardLook(order, now);
  return (
    <button type="button" onClick={() => onOpen(order)} style={{ ...PLAIN_BUTTON, background: look.background, border: `1px solid ${look.border}`, padding: 6, fontSize: 11 }}>
      <span style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0 4px", fontFamily: "'Source Code Pro', monospace" }}>
        <span>{order.code}</span>
        <span>{order.delivery.time}</span>
      </span>
      <span style={{ display: "block", fontWeight: 600 }}>{summary(order)}</span>
      <span style={{ display: "block" }}>{look.label}</span>
    </button>
  );
}

function Grid({ days, orders, now, hours, onOpen }: {
  days: Dayjs[];
  orders: AdminOrder[];
  now: Dayjs;
  hours: { open: string; close: string };
  onOpen: (order: AdminOrder) => void;
}) {
  const slots = [
    { label: `${hours.open} – 11:00`, from: "00:00", to: "11:00" },
    { label: "11:00 – 15:00", from: "11:00", to: "15:00" },
    { label: `15:00 – ${hours.close}`, from: "15:00", to: "24:00" },
  ];
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", minWidth: days.length > 1 ? 96 + days.length * 120 : 0, borderCollapse: "collapse", tableLayout: "fixed", background: "#fff" }}>
        <thead>
          <tr>
            <th style={{ ...CELL, width: 96, textAlign: "left", fontWeight: 600, fontSize: 12 }}>Khung giờ</th>
            {days.map((day) => {
              const today = day.isSame(now, "day");
              return (
                <th key={iso(day)} style={{ ...CELL, textAlign: "left", fontWeight: 600, fontSize: 12, color: today ? "#A64F70" : undefined }}>
                  {`${today ? "Hôm nay" : WEEKDAYS[day.day()]} • ${day.format("DD/MM")}`}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot.from}>
              <th style={{ ...CELL, textAlign: "left", fontWeight: 400, fontSize: 12, fontFamily: "'Source Code Pro', monospace" }}>{slot.label}</th>
              {days.map((day) => {
                const here = orders
                  .filter((o) => o.delivery.date === iso(day) && o.delivery.time >= slot.from && o.delivery.time < slot.to)
                  .sort((a, b) => a.delivery.time.localeCompare(b.delivery.time));
                return (
                  <td key={iso(day)} style={CELL}>
                    <Space orientation="vertical" size={4} style={{ width: "100%" }}>
                      {here.length ? here.map((o) => <OrderCard key={o.id} order={o} now={now} onOpen={onOpen} />) : <Typography.Text type="secondary">—</Typography.Text>}
                    </Space>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Month({ days, orders, now, onPick }: { days: Dayjs[]; orders: AdminOrder[]; now: Dayjs; onPick: (day: Dayjs) => void }) {
  const blanks = (days[0].day() + 6) % 7;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
      {[1, 2, 3, 4, 5, 6, 0].map((day) => (
        <div key={day} style={{ fontSize: 12, fontWeight: 600 }}>
          {WEEKDAYS[day]}
        </div>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <div key={`blank-${i}`} />
      ))}
      {days.map((day) => {
        const here = orders.filter((o) => o.delivery.date === iso(day));
        const late = here.filter((o) => atRisk(o, now)).length;
        return (
          <button
            type="button"
            key={iso(day)}
            onClick={() => onPick(day)}
            style={{ ...PLAIN_BUTTON, minHeight: 76, padding: 8, border: BORDER, background: day.isSame(now, "day") ? "#FADCE6" : "#fff", fontSize: 12 }}
          >
            <span style={{ display: "block", fontWeight: 600 }}>{day.date()}</span>
            {here.length > 0 && <span style={{ display: "block" }}>{`${here.length} đơn`}</span>}
            {late > 0 && <span style={{ display: "block", color: "#B3424A" }}>{`${late} nguy cơ trễ`}</span>}
          </button>
        );
      })}
    </div>
  );
}

export default function DeliveryPage() {
  const now = shopTime();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => shopTime().startOf("day"));
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  const [from, to] = range(view, anchor);
  const orders = useDeliveries(iso(from), iso(to));
  const todays = useDeliveries(iso(now), iso(now));
  const config = useQuery({ queryKey: ["admin", "shop-config"], queryFn: getShopConfig });
  const late = todays.data?.filter((o) => atRisk(o, now)).length ?? 0;

  const days = daysBetween(from, to);
  const title = {
    day: `${WEEKDAYS[anchor.day()]} ${anchor.format("DD/MM/YYYY")}`,
    week: `Tuần ${from.format("DD/MM")} – ${to.format("DD/MM/YYYY")}`,
    month: `Tháng ${anchor.format("MM/YYYY")}`,
  }[view];

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Space wrap align="center">
        <Typography.Title level={1} style={{ margin: 0 }}>
          Lịch giao hàng theo đơn
        </Typography.Title>
        {late > 0 && <Tag color="error">{`${late} đơn nguy cơ trễ hôm nay`}</Tag>}
      </Space>
      <Card styles={{ body: { padding: 12, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" } }}>
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            { value: "day", label: "Ngày" },
            { value: "week", label: "Tuần" },
            { value: "month", label: "Tháng" },
          ]}
        />
        <Space.Compact>
          <Button onClick={() => setAnchor(anchor.subtract(1, view))}>Trước</Button>
          <Button onClick={() => setAnchor(shopTime().startOf("day"))}>Hôm nay</Button>
          <Button onClick={() => setAnchor(anchor.add(1, view))}>Sau</Button>
        </Space.Compact>
        <strong>{title}</strong>
        <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
          {LEGEND.map((item) => (
            <span key={item.label} style={{ background: item.background, padding: "2px 8px", fontSize: 12 }}>
              {item.label}
            </span>
          ))}
        </span>
      </Card>
      {orders.isError && (
        <Alert type="error" showIcon title={describeError(orders.error)} action={<Button onClick={() => void orders.refetch()}>Thử lại</Button>} />
      )}
      {orders.isPending && <Spin />}
      {orders.data &&
        (view === "month" ? (
          <Month
            days={days}
            orders={orders.data}
            now={now}
            onPick={(day) => {
              setAnchor(day);
              setView("day");
            }}
          />
        ) : (
          <Grid days={days} orders={orders.data} now={now} hours={config.data?.deliveryHours ?? { open: "07:00", close: "21:00" }} onOpen={setSelected} />
        ))}
      {selected && <OrderDrawer order={selected} onClose={() => setSelected(null)} onChange={setSelected} />}
    </Space>
  );
}
