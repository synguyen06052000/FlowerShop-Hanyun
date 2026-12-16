import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Input, InputNumber, Table } from "antd";
import { useRef, useState } from "react";
import { deleteDayLimit, listDayLimits, listProducts, setDayLimit, updateProduct, type AdminProduct } from "../api/catalog";
import { describeError } from "../api/errors";
import { dmy } from "../format";

type CellProps = {
  label: string;
  value: number | null;
  placeholder?: string;
  /** không được để trống: xóa ô thì trả lại số cũ */
  required?: boolean;
  onSave: (value: number | null) => Promise<unknown>;
};

/** Ô số lưu khi rời ô hoặc nhấn Enter, và chỉ khi giá trị đổi. */
function LimitCell({ label, value, placeholder, required, onSave }: CellProps) {
  const [draft, setDraft] = useState(value);
  const sent = useRef(value);
  const commit = () => {
    if (required && draft === null) return setDraft(value);
    if (draft === sent.current) return;
    sent.current = draft;
    // Lưu hỏng thì quên lần gửi này, để nhấn Enter lại là gửi lại.
    onSave(draft).catch(() => {
      sent.current = value;
    });
  };
  return (
    <InputNumber aria-label={label} min={0} max={100_000} precision={0} value={draft} placeholder={placeholder} onChange={setDraft} onBlur={commit} onPressEnter={commit} style={{ width: 90 }} />
  );
}

export default function ProductLimits() {
  const client = useQueryClient();
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: listProducts });
  const all = products.data ?? [];
  const [date, setDate] = useState("");
  const [error, setError] = useState("");

  const days = useQueries({
    queries: (date ? all : []).map((p) => ({ queryKey: ["admin", "products", p.id, "days"], queryFn: () => listDayLimits(p.id) })),
  });

  const done = () => {
    setError("");
    void client.invalidateQueries({ queryKey: ["admin", "products"] });
  };
  const fail = (e: unknown) => setError(describeError(e));
  const saveUsual = useMutation({
    mutationFn: ({ product: p, limit }: { product: AdminProduct; limit: number }) =>
      updateProduct(p.id, {
        name: p.name,
        flowers: p.flowers,
        description: p.description,
        category_ids: p.categoryIds,
        sizes: p.sizes.map((s) => ({ id: s.id, price: s.price, note: s.note })),
        daily_limit: limit,
        is_active: p.isActive,
      }),
    onSuccess: done,
    onError: fail,
  });
  const saveDay = useMutation({
    mutationFn: async ({ id, limit }: { id: number; limit: number | null }) => {
      if (limit === null) await deleteDayLimit(id, date);
      else await setDayLimit(id, date, limit);
    },
    onSuccess: done,
    onError: fail,
  });

  return (
    <Card size="small" title="Giới hạn số lượng theo từng sản phẩm / ngày">
      <label htmlFor="limits-date" style={{ display: "block", fontSize: 12 }}>
        Xem giới hạn ngày
      </label>
      <Input id="limits-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 180, marginBottom: 8 }} />
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 8 }} />}
      {products.isError && (
        <Alert type="error" showIcon title={describeError(products.error)} action={<Button onClick={() => void products.refetch()}>Thử lại</Button>} />
      )}
      <Table
        size="small"
        rowKey="id"
        loading={products.isPending}
        pagination={false}
        dataSource={all}
        columns={[
          { title: "Sản phẩm", dataIndex: "name" },
          {
            title: "Mặc định / ngày",
            render: (_, p: AdminProduct) => (
              <LimitCell
                key={p.dailyLimit}
                label={`Mặc định của ${p.name}`}
                value={p.dailyLimit}
                // Mẫu nào cũng phải có giới hạn mặc định.
                required
                onSave={(limit) => saveUsual.mutateAsync({ product: p, limit: limit! })}
              />
            ),
          },
          ...(date
            ? [
                {
                  title: `Ngày ${dmy(date)}`,
                  render: (_: unknown, p: AdminProduct, index: number) => {
                    const loaded = days[index]?.data;
                    if (!loaded) return "…";
                    const own = loaded.find((d) => d.date === date)?.limit ?? null;
                    return (
                      <LimitCell
                        key={`${date}-${own}`}
                        label={`Ngày ${dmy(date)} của ${p.name}`}
                        value={own}
                        placeholder={String(p.dailyLimit)}
                        onSave={(limit) => saveDay.mutateAsync({ id: p.id, limit })}
                      />
                    );
                  },
                },
              ]
            : []),
        ]}
      />
    </Card>
  );
}
