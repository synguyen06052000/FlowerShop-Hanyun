import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Input, InputNumber, Space, Table } from "antd";
import { useState } from "react";
import { describeError } from "../api/errors";
import { getDay, listSpecialDays, resetDay, saveDay, type Day, type Settings } from "../api/shop";
import { dmy } from "../format";

/** Ngày được chọn: hiện giá trị đang áp dụng, lưu chỉ những gì khác cấu hình chung. */
function DayForm({ day, settings, onDone }: { day: Day; settings: Settings; onDone: () => void }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(day.delivery_open);
  const [close, setClose] = useState(day.delivery_close);
  const [limit, setLimit] = useState<number | null>(day.order_limit);
  const [error, setError] = useState("");

  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["admin", "day", day.date] });
    void client.invalidateQueries({ queryKey: ["admin", "days"] });
    onDone();
  };
  const save = useMutation({
    mutationFn: () =>
      saveDay(day.date, {
        delivery_open: open === settings.delivery_open ? null : open,
        delivery_close: close === settings.delivery_close ? null : close,
        order_limit: limit === settings.default_order_limit ? null : limit,
      }),
    onSuccess: refresh,
    onError: (e) => setError(describeError(e)),
  });
  const reset = useMutation({ mutationFn: () => resetDay(day.date), onSuccess: refresh, onError: (e) => setError(describeError(e)) });

  const submit = () => {
    if (!open || !close || open >= close) return setError("Giờ mở cửa phải trước giờ đóng cửa.");
    if (limit === null || !Number.isInteger(limit) || limit < 0 || limit > 100_000) return setError("Số đơn từ 0 đến 100.000.");
    setError("");
    save.mutate();
  };

  return (
    <Space orientation="vertical" style={{ width: "100%" }}>
      {error && <Alert type="error" showIcon title={error} />}
      <Space wrap align="end">
        <div>
          <label htmlFor="day-open" style={{ display: "block" }}>Giao từ</label>
          <Input id="day-open" type="time" value={open} onChange={(e) => setOpen(e.target.value)} />
        </div>
        <div>
          <label htmlFor="day-close" style={{ display: "block" }}>Giao đến</label>
          <Input id="day-close" type="time" value={close} onChange={(e) => setClose(e.target.value)} />
        </div>
        <div>
          <label htmlFor="day-limit" style={{ display: "block" }}>Số đơn tối đa trong ngày</label>
          <InputNumber id="day-limit" min={0} max={100_000} precision={0} value={limit} onChange={setLimit} />
        </div>
        <Button type="primary" onClick={submit} loading={save.isPending}>
          Lưu cho ngày này
        </Button>
        <Button onClick={() => reset.mutate()} loading={reset.isPending}>
          Dùng cấu hình mặc định
        </Button>
      </Space>
    </Space>
  );
}

export default function SpecialDay({ settings }: { settings: Settings }) {
  const [date, setDate] = useState("");
  const day = useQuery({ queryKey: ["admin", "day", date], queryFn: () => getDay(date), enabled: Boolean(date) });
  const special = useQuery({ queryKey: ["admin", "days"], queryFn: listSpecialDays });

  return (
    <section aria-label="Chỉnh riêng từng ngày">
      <Card size="small" title="Chỉnh riêng từng ngày (Lễ / Tết)">
        {special.isError && <Alert type="error" showIcon title={describeError(special.error)} />}
        <Table
          size="small"
          rowKey="date"
          loading={special.isPending}
          pagination={false}
          locale={{ emptyText: "Chưa có ngày nào chỉnh riêng." }}
          dataSource={special.data ?? []}
          columns={[
            {
              title: "Ngày",
              render: (_, d: Day) => (
                <Button type="link" size="small" onClick={() => setDate(d.date)}>
                  {dmy(d.date)}
                </Button>
              ),
            },
            { title: "Giới hạn đơn", render: (_, d: Day) => (d.order_limit === 0 ? "Khóa nhận đơn" : `${d.order_limit} đơn`) },
            { title: "Khung giờ", render: (_, d: Day) => `${d.delivery_open} – ${d.delivery_close}` },
          ]}
        />
        <p style={{ fontSize: 12, color: "#7D6870" }}>
          Chọn một ngày giao để đổi khung giờ giao hoặc số đơn tối đa riêng cho ngày đó (ngày nghỉ: đặt 0 đơn).
        </p>
        <label htmlFor="special-date" style={{ display: "block" }}>
          Ngày
        </label>
        <Input id="special-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 200, marginBottom: 16 }} />
        {day.isError && <Alert type="error" showIcon title={describeError(day.error)} />}
        {day.data && (
          // Đổi ngày hoặc lưu xong thì dựng lại form theo giá trị mới.
          <DayForm key={`${day.data.date}-${day.dataUpdatedAt}`} day={day.data} settings={settings} onDone={() => undefined} />
        )}
      </Card>
    </section>
  );
}
