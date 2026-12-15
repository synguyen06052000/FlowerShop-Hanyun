import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Input, InputNumber, Radio, Space, Table, Tag, Typography } from "antd";
import { useRef, useState } from "react";
import { newRequestId } from "@/shared/orders/api";
import { formatVnd } from "@/shared/format";
import { useAdmin } from "../auth/useAdmin";
import { describeError } from "../api/errors";
import { getOrder, type AdminOrder } from "../api/orders";
import { getLedger, PAYMENT_LABEL, recordPayment, type Ledger, type PaymentEntry, type PaymentKind, type PaymentMethod } from "../api/payments";
import { stamp } from "../format";

const METHOD: Record<string, string> = { chuyen_khoan: "Chuyển khoản", tien_mat: "Tiền mặt" };
const KIND: Record<string, string> = { thu: "Thu", hoan: "Hoàn" };

type Props = { order: AdminOrder; onOrderChange: (order: AdminOrder) => void };

const AMOUNT_MAX = 10_000_000_000;

export default function PaymentSection({ order, onOrderChange }: Props) {
  const ledger = useQuery({ queryKey: ["admin", "payments", order.id], queryFn: () => getLedger(order.id) });
  const me = useAdmin().data;
  // Backend chỉ trả mã người ghi; tên thì chưa có nên chỉ phân biệt "bạn" với người khác.
  const who = (id: number | null) => (id === null ? "—" : id === me?.id ? "Bạn" : `Quản trị viên #${id}`);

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
              { title: "Người ghi", dataIndex: "actorId", render: who },
              { title: "Ghi chú", dataIndex: "note" },
            ]}
          />
          <RecordForm order={order} ledger={ledger.data} onOrderChange={onOrderChange} />
        </Space>
      )}
    </section>
  );
}

function RecordForm({ order, ledger, onOrderChange }: { order: AdminOrder; ledger: Ledger; onOrderChange: (o: AdminOrder) => void }) {
  const client = useQueryClient();
  const { summary } = ledger;
  // Gợi ý: đơn đã hủy còn nợ khách thì hoàn; không thì thu khoản bắt buộc còn thiếu, rồi phần còn lại.
  const owedRefund = summary.refundDue > 0;
  const mandatoryLeft = Math.max(order.payNow - summary.paid, 0);
  const suggested = {
    kind: (owedRefund ? "hoan" : "thu") as PaymentKind,
    amount: owedRefund ? summary.refundDue : order.status === "cho_xac_nhan" && mandatoryLeft > 0 ? mandatoryLeft : summary.outstanding,
    method: (order.status === "dang_giao" || order.status === "hoan_thanh" ? "tien_mat" : "chuyen_khoan") as PaymentMethod,
  };

  // undefined = chưa chạm vào ô, dùng gợi ý.
  const [kind, setKind] = useState<PaymentKind>();
  const [amount, setAmount] = useState<number | null | undefined>();
  const [method, setMethod] = useState<PaymentMethod>();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const shownKind = kind ?? suggested.kind;
  const shownMethod = method ?? suggested.method;
  const shownAmount = amount === undefined ? (suggested.amount > 0 ? suggested.amount : null) : amount;

  // Một mã cho mỗi lần ghi: bấm lại sau lỗi mạng giữ mã; đổi nội dung hay ghi xong thì lấy mã mới.
  const requestId = useRef(newRequestId());
  const sending = useRef(false);
  const edited = <T,>(set: (value: T) => void) => (value: T) => {
    requestId.current = newRequestId();
    set(value);
  };

  const record = useMutation({
    mutationFn: () =>
      recordPayment(order.id, { requestId: requestId.current, kind: shownKind, amount: shownAmount as number, method: shownMethod, note }),
    onSuccess: async (updated) => {
      client.setQueryData(["admin", "payments", order.id], updated);
      requestId.current = newRequestId();
      setKind(undefined);
      setAmount(undefined);
      setMethod(undefined);
      setNote("");
      setProblem("");
      void client.invalidateQueries({ queryKey: ["admin", "orders"] });
      try {
        onOrderChange(await getOrder(order.id)); // đơn có thể vừa tự xác nhận
      } catch {
        /* giữ dữ liệu đang hiện */
      }
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  function submit() {
    if (sending.current) return;
    if (shownAmount === null || !Number.isInteger(shownAmount) || shownAmount < 1 || shownAmount > AMOUNT_MAX) {
      setProblem("Nhập số tiền là số nguyên dương.");
      return;
    }
    setProblem("");
    sending.current = true;
    record.mutate();
  }

  return (
    <section aria-label="Ghi vào sổ">
      <Typography.Title level={3} style={{ fontSize: 14 }}>
        Ghi khoản thu / hoàn
      </Typography.Title>
      <Space orientation="vertical" size="small" style={{ width: "100%" }}>
        <Radio.Group
          aria-label="Loại"
          optionType="button"
          value={shownKind}
          onChange={(e) => edited(setKind)(e.target.value as PaymentKind)}
          options={[{ label: "Thu", value: "thu" }, { label: "Hoàn", value: "hoan" }]}
        />
        <div>
          <label htmlFor="pay-amount" style={{ display: "block" }}>
            Số tiền
          </label>
          <InputNumber
            id="pay-amount"
            style={{ width: 200 }}
            min={-AMOUNT_MAX}
            step={1000}
            value={shownAmount}
            onChange={(value) => edited(setAmount)(value as number | null)}
          />
        </div>
        <Radio.Group
          aria-label="Hình thức"
          optionType="button"
          value={shownMethod}
          onChange={(e) => edited(setMethod)(e.target.value as PaymentMethod)}
          options={[{ label: "Chuyển khoản", value: "chuyen_khoan" }, { label: "Tiền mặt", value: "tien_mat" }]}
        />
        <div>
          <label htmlFor="pay-note" style={{ display: "block" }}>
            Ghi chú
          </label>
          <Input id="pay-note" maxLength={300} value={note} onChange={(e) => edited(setNote)(e.target.value)} />
        </div>
        {problem && <Typography.Text type="danger">{problem}</Typography.Text>}
        {record.isError && <Alert type="error" showIcon title={describeError(record.error)} />}
        <Button type="primary" loading={record.isPending} onClick={submit}>
          Ghi vào sổ
        </Button>
      </Space>
    </section>
  );
}
