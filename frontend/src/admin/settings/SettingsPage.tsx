import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Col, Form, Input, InputNumber, Row, Space, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import { getSettings, saveSettings, type Settings } from "../api/shop";
import ProductLimits from "./ProductLimits";
import SpecialDay from "./SpecialDay";

const FEE_MAX = 10_000_000;
const LIMIT_MAX = 100_000;

function SettingsForm({ settings }: { settings: Settings }) {
  const client = useQueryClient();
  const [form] = Form.useForm<Settings>();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: (data) => {
      setError("");
      setSaved(true);
      client.setQueryData(["admin", "settings"], data);
      // Giờ làm việc ở sidebar lấy từ cấu hình công khai.
      void client.invalidateQueries({ queryKey: ["admin", "shop-config"] });
    },
    onError: (e) => {
      setSaved(false);
      setError(describeError(e));
    },
  });

  const submit = (values: Settings) => {
    setSaved(false);
    const body: Settings = {
      ...values,
      bank_name: values.bank_name.trim(),
      bank_account_number: values.bank_account_number.trim(),
      bank_account_holder: values.bank_account_holder.trim(),
    };
    if (body.delivery_open >= body.delivery_close || body.working_open >= body.working_close) {
      return setError("Giờ mở cửa phải trước giờ đóng cửa.");
    }
    if (!Number.isInteger(body.shipping_fee) || body.shipping_fee < 0 || body.shipping_fee > FEE_MAX) {
      return setError(`Phí giao từ 0đ đến ${formatVnd(FEE_MAX)}.`);
    }
    setError("");
    save.mutate(body);
  };

  const hour = (name: keyof Settings, label: string) => (
    <Form.Item label={label} name={name} rules={[{ required: true, message: "Vui lòng nhập giờ." }]}>
      <Input type="time" />
    </Form.Item>
  );
  const pair = (left: React.ReactNode, right: React.ReactNode) => (
    <Row gutter={12}>
      <Col span={12}>{left}</Col>
      <Col span={12}>{right}</Col>
    </Row>
  );

  return (
    // `component={false}`: các thẻ nằm ở hai cột và có ô nhập riêng, không lồng được trong một thẻ <form>.
    <Form form={form} component={false} layout="vertical" initialValues={settings} onFinish={submit} requiredMark={false}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <Typography.Title level={1} style={{ margin: 0 }}>
          Cấu hình vận hành &amp; Tiệm hoa
        </Typography.Title>
        <Button type="primary" onClick={() => form.submit()} loading={save.isPending}>
          Lưu thay đổi
        </Button>
      </div>
      {error && <Alert type="error" showIcon title={error} />}
      {saved && <Alert type="success" showIcon title="Đã lưu cấu hình." />}
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={12}>
          <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
            <Card size="small" title="Lịch giao & Giới hạn mặc định">
              {pair(hour("delivery_open", "Giờ giao từ"), hour("delivery_close", "Giờ giao đến"))}
              {pair(hour("working_open", "Giờ làm việc từ"), hour("working_close", "Giờ làm việc đến"))}
              {pair(
                <Form.Item label="Số đơn tối đa mỗi ngày" name="default_order_limit" rules={[{ required: true, message: "Vui lòng nhập số đơn." }]}>
                  <InputNumber min={0} max={LIMIT_MAX} precision={0} style={{ width: "100%" }} />
                </Form.Item>,
                <Form.Item label="Phí giao mặc định" name="shipping_fee" rules={[{ required: true, message: "Vui lòng nhập phí giao." }]}>
                  <InputNumber min={0} step={1000} precision={0} style={{ width: "100%" }} />
                </Form.Item>,
              )}
            </Card>
            <ProductLimits />
            <SpecialDay settings={settings} />
          </Space>
        </Col>
        <Col xs={24} xl={12}>
          <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
            <Card size="small" title="Tài khoản ngân hàng">
              <p style={{ marginTop: 0, fontSize: 12, color: "#7D6870" }}>Chưa nhập đủ ba ô này thì khách không đặt được đơn.</p>
              {pair(
                <Form.Item label="Ngân hàng" name="bank_name">
                  <Input maxLength={120} />
                </Form.Item>,
                <Form.Item label="Số tài khoản" name="bank_account_number">
                  <Input maxLength={120} />
                </Form.Item>,
              )}
              <Form.Item label="Chủ tài khoản" name="bank_account_holder">
                <Input maxLength={120} />
              </Form.Item>
            </Card>
            <Card size="small" title="Chính sách đặt trước">
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>Khách đặt trước giờ nhận tối thiểu 24 giờ.</li>
                <li>Khách tự hủy đơn khi còn ít nhất 24 giờ trước giờ nhận.</li>
                <li>Đơn chưa chuyển khoản tự hủy sau 2 giờ làm việc.</li>
              </ul>
              <p style={{ marginBottom: 0, fontSize: 12, color: "#7D6870" }}>Các mốc này cố định trong hệ thống, chưa chỉnh được ở đây.</p>
            </Card>
          </Space>
        </Col>
      </Row>
    </Form>
  );
}

export default function SettingsPage() {
  const settings = useQuery({ queryKey: ["admin", "settings"], queryFn: getSettings });

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      {settings.isError && (
        <>
          <Typography.Title level={1} style={{ margin: 0 }}>
            Cấu hình vận hành &amp; Tiệm hoa
          </Typography.Title>
          <Alert type="error" showIcon title={describeError(settings.error)} action={<Button onClick={() => void settings.refetch()}>Thử lại</Button>} />
        </>
      )}
      {settings.data && <SettingsForm settings={settings.data} />}
    </Space>
  );
}
