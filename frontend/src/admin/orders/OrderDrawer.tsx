import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Drawer, InputNumber, Popconfirm, Space, Table, Tag, Timeline, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import { getOrder, setShippingFee, setStatus, STATUS_LABEL, type AdminOrder } from "../api/orders";
import { dmy, stamp } from "../format";
import PaymentSection from "./PaymentSection";

const STEPS = ["da_xac_nhan", "dang_chuan_bi", "dang_giao", "hoan_thanh"];
const ACTOR: Record<string, string> = { khach: "Khách đặt", admin: "Chủ tiệm", he_thong: "Hệ thống" };
const FEE_MAX = 10_000_000;

type Props = { order: AdminOrder; onClose: () => void; onChange: (order: AdminOrder) => void };

export default function OrderDrawer({ order, onClose, onChange }: Props) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const [feeError, setFeeError] = useState("");
  const [fee, setFee] = useState<number | null>(order.totals.shippingFee);
  const cancelled = order.status === "da_huy";

  const changed = (updated: AdminOrder) => {
    setError("");
    onChange(updated);
    refreshLists();
  };
  // Đổi trạng thái hay phí giao làm đổi các số trong sổ (đơn hủy thành "cần hoàn"): đọc lại cả sổ.
  const refreshLists = () => {
    void client.invalidateQueries({ queryKey: ["admin", "orders"] });
    void client.invalidateQueries({ queryKey: ["admin", "payments", order.id] });
  };
  const failed = async (e: unknown) => {
    setError(describeError(e));
    // Trạng thái trên màn có thể đã cũ (đơn vừa quá hạn hoặc bị hủy): đọc lại.
    try {
      onChange(await getOrder(order.id));
    } catch {
      /* giữ nguyên dữ liệu đang hiện */
    }
    refreshLists();
  };

  const status = useMutation({ mutationFn: (next: string) => setStatus(order.id, next), onSuccess: changed, onError: failed });
  const shipping = useMutation({
    mutationFn: (value: number) => setShippingFee(order.id, value),
    onSuccess: (updated) => {
      changed(updated);
      setFee(updated.totals.shippingFee);
    },
    onError: failed,
  });

  const saveFee = () => {
    if (fee === null || !Number.isInteger(fee) || fee < 0 || fee > FEE_MAX) {
      setFeeError(`Phí giao từ 0đ đến ${formatVnd(FEE_MAX)}.`);
      return;
    }
    setFeeError("");
    shipping.mutate(fee);
  };

  const { delivery, orderer, totals } = order;
  return (
    <Drawer open onClose={onClose} size="large" title={`Đơn ${order.code}`}>
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        {error && <Alert type="error" showIcon title={error} />}

        <section aria-label="Trạng thái">
          <Typography.Title level={2} style={{ fontSize: 16 }}>
            Trạng thái: <Tag>{STATUS_LABEL[order.status]}</Tag>
          </Typography.Title>
          <Space wrap>
            {STEPS.map((step) => (
              <Button
                key={step}
                aria-pressed={order.status === step}
                type={order.status === step ? "primary" : "default"}
                disabled={cancelled || status.isPending}
                onClick={() => order.status !== step && status.mutate(step)}
              >
                {STATUS_LABEL[step]}
              </Button>
            ))}
            <Popconfirm
              title="Hủy đơn này?"
              description="Đơn đã hủy không đổi lại được."
              okText="Xác nhận hủy"
              cancelText="Giữ lại"
              okButtonProps={{ danger: true }}
              onConfirm={() => status.mutate("da_huy")}
              disabled={cancelled}
            >
              <Button danger disabled={cancelled || status.isPending}>
                Hủy đơn
              </Button>
            </Popconfirm>
          </Space>
        </section>

        <Descriptions title="Giao hàng" column={1} size="small" bordered>
          <Descriptions.Item label="Nhận lúc">{`${dmy(delivery.date)} ${delivery.time}`}</Descriptions.Item>
          <Descriptions.Item label="Người nhận">{`${delivery.name} • ${delivery.phone}`}</Descriptions.Item>
          <Descriptions.Item label="Địa chỉ">{delivery.address}</Descriptions.Item>
          <Descriptions.Item label="Lời nhắn thiệp">{delivery.card || "—"}</Descriptions.Item>
        </Descriptions>

        <Descriptions title="Người đặt" column={1} size="small" bordered>
          <Descriptions.Item label="Họ tên">{orderer.name}</Descriptions.Item>
          <Descriptions.Item label="Liên hệ">{`${orderer.phone} • ${orderer.email}`}</Descriptions.Item>
          <Descriptions.Item label="Ghi chú">{orderer.note || "—"}</Descriptions.Item>
          <Descriptions.Item label="Đặt lúc">{stamp(order.placedAt)}</Descriptions.Item>
          <Descriptions.Item label="Hạn thanh toán">{stamp(order.paymentDeadline)}</Descriptions.Item>
        </Descriptions>

        <Table
          size="small"
          pagination={false}
          rowKey={(line) => `${line.name}-${line.sizeName}`}
          dataSource={order.lines}
          columns={[
            { title: "Mẫu hoa", dataIndex: "name" },
            { title: "Kích thước", dataIndex: "sizeName" },
            { title: "Đơn giá", dataIndex: "unitPrice", render: formatVnd },
            { title: "SL", dataIndex: "qty" },
          ]}
        />

        <Descriptions title="Thanh toán" column={1} size="small" bordered>
          <Descriptions.Item label="Tiền hoa">{formatVnd(totals.itemsTotal)}</Descriptions.Item>
          <Descriptions.Item label="Phí giao">{formatVnd(totals.shippingFee)}</Descriptions.Item>
          <Descriptions.Item label="Tổng">{formatVnd(totals.total)}</Descriptions.Item>
          <Descriptions.Item label="Hình thức">
            {order.payMode === "deposit" ? "Cọc 30%" : "Thanh toán đủ 100%"}
          </Descriptions.Item>
          <Descriptions.Item label="Khách cần chuyển ngay">{formatVnd(order.payNow)}</Descriptions.Item>
        </Descriptions>

        <PaymentSection order={order} onOrderChange={onChange} />

        <section aria-label="Sửa phí giao">
          <label htmlFor="order-fee">Phí giao</label>
          <Space align="start" style={{ display: "flex", marginTop: 4 }}>
            <InputNumber
              id="order-fee"
              min={0}
              step={1000}
              value={fee}
              disabled={cancelled}
              onChange={(value) => setFee(value)}
              style={{ width: 180 }}
            />
            <Button onClick={saveFee} loading={shipping.isPending} disabled={cancelled}>
              Lưu phí giao
            </Button>
          </Space>
          {feeError && <Typography.Text type="danger">{feeError}</Typography.Text>}
        </section>

        <section aria-label="Lịch sử">
          <Typography.Title level={2} style={{ fontSize: 16 }}>
            Lịch sử
          </Typography.Title>
          <Timeline
            items={order.history.map((entry) => ({
              content: `${stamp(entry.changedAt)} • ${STATUS_LABEL[entry.newStatus]} • ${ACTOR[entry.actor] ?? entry.actor}`,
            }))}
          />
        </section>
      </Space>
    </Drawer>
  );
}
