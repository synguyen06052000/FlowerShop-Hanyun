import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Divider, Form, Input, InputNumber, Space, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { describeError } from "../api/errors";
import { getSettings, saveSettings, type Settings } from "../api/shop";
import SpecialDay from "./SpecialDay";

const FEE_MAX = 10_000_000;
const LIMIT_MAX = 100_000;

function SettingsForm({ settings }: { settings: Settings }) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: (data) => {
      setError("");
      setSaved(true);
      client.setQueryData(["admin", "settings"], data);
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
      <Input type="time" style={{ width: 140 }} />
    </Form.Item>
  );

  return (
    <Form layout="vertical" initialValues={settings} onFinish={submit} requiredMark={false} style={{ maxWidth: 560 }}>
      <Typography.Title level={2} style={{ fontSize: 18 }}>
        Giờ giao và giờ làm việc
      </Typography.Title>
      <Space wrap>
        {hour("delivery_open", "Giờ giao từ")}
        {hour("delivery_close", "Giờ giao đến")}
      </Space>
      <br />
      <Space wrap>
        {hour("working_open", "Giờ làm việc từ")}
        {hour("working_close", "Giờ làm việc đến")}
      </Space>
      <Typography.Paragraph type="secondary">
        Đơn chưa chuyển khoản tự hủy sau 2 giờ làm việc.
      </Typography.Paragraph>
      <Space wrap>
        <Form.Item label="Số đơn tối đa mỗi ngày" name="default_order_limit" rules={[{ required: true, message: "Vui lòng nhập số đơn." }]}>
          <InputNumber min={0} max={LIMIT_MAX} precision={0} />
        </Form.Item>
        <Form.Item label="Phí giao mặc định" name="shipping_fee" rules={[{ required: true, message: "Vui lòng nhập phí giao." }]}>
          <InputNumber min={0} step={1000} precision={0} style={{ width: 180 }} />
        </Form.Item>
      </Space>
      <Divider />
      <Typography.Title level={2} style={{ fontSize: 18 }}>
        Tài khoản nhận tiền
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        Chưa nhập đủ ba ô này thì khách không đặt được đơn.
      </Typography.Paragraph>
      <Form.Item label="Ngân hàng" name="bank_name">
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item label="Số tài khoản" name="bank_account_number">
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item label="Chủ tài khoản" name="bank_account_holder">
        <Input maxLength={120} />
      </Form.Item>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      {saved && <Alert type="success" showIcon title="Đã lưu cấu hình." style={{ marginBottom: 16 }} />}
      <Button type="primary" htmlType="submit" loading={save.isPending}>
        Lưu cấu hình
      </Button>
    </Form>
  );
}

export default function SettingsPage() {
  const settings = useQuery({ queryKey: ["admin", "settings"], queryFn: getSettings });

  return (
    <Space orientation="vertical" size="large" style={{ width: "100%" }}>
      <Typography.Title level={1} style={{ margin: 0 }}>
        Cấu hình
      </Typography.Title>
      {settings.isError && (
        <Alert type="error" showIcon title={describeError(settings.error)} action={<Button onClick={() => void settings.refetch()}>Thử lại</Button>} />
      )}
      {settings.data && (
        <>
          <SettingsForm settings={settings.data} />
          <Divider />
          <SpecialDay settings={settings.data} />
        </>
      )}
    </Space>
  );
}
