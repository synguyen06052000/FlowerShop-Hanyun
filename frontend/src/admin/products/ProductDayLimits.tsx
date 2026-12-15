import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, InputNumber, Space, Table, Typography } from "antd";
import { useState } from "react";
import { deleteDayLimit, listDayLimits, setDayLimit } from "../api/catalog";
import { describeError } from "../api/errors";
import { dmy } from "../format";

export default function ProductDayLimits({ productId, usual }: { productId: number; usual: number }) {
  const client = useQueryClient();
  const key = ["admin", "products", productId, "days"];
  const days = useQuery({ queryKey: key, queryFn: () => listDayLimits(productId) });
  const [date, setDate] = useState("");
  const [limit, setLimit] = useState<number | null>(0);
  const [error, setError] = useState("");

  const refresh = () => {
    setError("");
    void client.invalidateQueries({ queryKey: key });
  };
  const save = useMutation({ mutationFn: () => setDayLimit(productId, date, limit ?? 0), onSuccess: refresh, onError: (e) => setError(describeError(e)) });
  const remove = useMutation({ mutationFn: (day: string) => deleteDayLimit(productId, day), onSuccess: refresh, onError: (e) => setError(describeError(e)) });

  const submit = () => {
    if (!date) return setError("Vui lòng chọn ngày.");
    if (limit === null || !Number.isInteger(limit) || limit < 0 || limit > 100_000) return setError("Số bó từ 0 đến 100.000.");
    save.mutate();
  };

  return (
    <section aria-label="Giới hạn theo ngày">
      <Typography.Title level={2} style={{ fontSize: 16 }}>
        Giới hạn theo ngày
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        Ngày thường nhận tối đa {usual} bó. Đặt 0 để mẫu này nghỉ nhận đơn trong ngày đó.
      </Typography.Paragraph>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 8 }} />}
      <Space align="end" wrap>
        <div>
          <label htmlFor="limit-date" style={{ display: "block" }}>
            Ngày giao
          </label>
          <input id="limit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="limit-qty" style={{ display: "block" }}>
            Số bó tối đa
          </label>
          <InputNumber id="limit-qty" min={0} max={100_000} value={limit} onChange={setLimit} />
        </div>
        <Button onClick={submit} loading={save.isPending}>
          Lưu giới hạn ngày
        </Button>
      </Space>
      <Table
        style={{ marginTop: 12 }}
        size="small"
        rowKey="date"
        pagination={false}
        loading={days.isPending}
        dataSource={days.data ?? []}
        columns={[
          { title: "Ngày", dataIndex: "date", render: dmy },
          { title: "Tối đa", dataIndex: "limit" },
          {
            title: "",
            render: (_, row) => (
              <Button size="small" onClick={() => remove.mutate(row.date)}>
                {`Bỏ giới hạn ${dmy(row.date)}`}
              </Button>
            ),
          },
        ]}
      />
    </section>
  );
}
