import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Checkbox, Drawer, Form, Input, InputNumber, Space, Switch } from "antd";
import { useState } from "react";
import { createProduct, listCategories, SIZES, updateProduct, type AdminProduct, type ProductBody, type SizeCode } from "../api/catalog";
import { describeError } from "../api/errors";
import ProductDayLimits from "./ProductDayLimits";
import ProductImages from "./ProductImages";

type SizeValue = { on?: boolean; price?: number | null; note?: string };
type Values = {
  name: string;
  flowers: string;
  description: string;
  categoryIds: number[];
  dailyLimit: number;
  isActive: boolean;
  sizes: Record<SizeCode, SizeValue>;
};

const initial = (product: AdminProduct | null): Values => ({
  name: product?.name ?? "",
  flowers: product?.flowers ?? "",
  description: product?.description ?? "",
  categoryIds: product?.categoryIds ?? [],
  dailyLimit: product?.dailyLimit ?? 5,
  isActive: product?.isActive ?? true,
  sizes: Object.fromEntries(
    SIZES.map(({ id }) => {
      const size = product?.sizes.find((s) => s.id === id);
      return [id, { on: Boolean(size), price: size?.price ?? null, note: size?.note ?? "" }];
    }),
  ) as Values["sizes"],
});

/** PUT thay toàn bộ: luôn gửi đủ mọi trường, kể cả `is_active` và `description`. */
export function toBody(values: Values): ProductBody {
  return {
    name: values.name.trim(),
    flowers: values.flowers.trim(),
    description: values.description.trim(),
    category_ids: values.categoryIds,
    sizes: SIZES.filter(({ id }) => values.sizes[id]?.on).map(({ id }) => ({
      id,
      price: values.sizes[id].price as number,
      note: (values.sizes[id].note ?? "").trim(),
    })),
    daily_limit: values.dailyLimit,
    is_active: values.isActive,
  };
}

type Props = { product: AdminProduct | null; onClose: () => void; onChange: (product: AdminProduct) => void };

export default function ProductDrawer({ product, onClose, onChange }: Props) {
  const client = useQueryClient();
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: listCategories });
  const [form] = Form.useForm<Values>();
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: (body: ProductBody) => (product ? updateProduct(product.id, body) : createProduct(body)),
    onSuccess: (saved) => {
      setError("");
      onChange(saved);
      void client.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (e) => setError(describeError(e)),
  });

  const submit = (values: Values) => {
    const body = toBody(values);
    if (body.sizes.length === 0) return setError("Chọn ít nhất một kích thước.");
    setError("");
    save.mutate(body);
  };

  return (
    <Drawer open onClose={onClose} size="large" title={product ? `Sửa ${product.name}` : "Thêm mẫu hoa"}>
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        <Form form={form} layout="vertical" initialValues={initial(product)} onFinish={submit} requiredMark={false}>
          <Form.Item label="Tên mẫu hoa" name="name" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên." }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item label="Các loại hoa" name="flowers" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập các loại hoa." }]}>
            <Input maxLength={500} />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={3} maxLength={5000} />
          </Form.Item>
          <Form.Item label="Danh mục" name="categoryIds">
            <Checkbox.Group options={(categories.data ?? []).map((c) => ({ label: c.name, value: c.id }))} />
          </Form.Item>
          <fieldset style={{ border: "1px solid #ddd", padding: 12, marginBottom: 16 }}>
            <legend>Kích thước và giá</legend>
            {SIZES.map(({ id, name }) => (
              <Space key={id} align="start" wrap style={{ display: "flex", marginBottom: 8 }}>
                <Form.Item name={["sizes", id, "on"]} valuePropName="checked" noStyle>
                  <Checkbox aria-label={`Bán ${name}`}>{name}</Checkbox>
                </Form.Item>
                <Form.Item name={["sizes", id, "price"]} noStyle>
                  <InputNumber aria-label={`Giá ${name}`} min={1} max={1_000_000_000} step={10_000} placeholder="Giá (đ)" />
                </Form.Item>
                <Form.Item name={["sizes", id, "note"]} noStyle>
                  <Input aria-label={`Ghi chú ${name}`} placeholder="Ghi chú (15 cành…)" maxLength={120} />
                </Form.Item>
              </Space>
            ))}
          </fieldset>
          <Form.Item label="Số bó tối đa mỗi ngày" name="dailyLimit" rules={[{ required: true, message: "Vui lòng nhập số bó." }]}>
            <InputNumber min={0} max={100_000} precision={0} />
          </Form.Item>
          <Form.Item label="Đang bán" name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>
          {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
          <Button type="primary" htmlType="submit" loading={save.isPending}>
            Lưu mẫu hoa
          </Button>
        </Form>
        {product && (
          <>
            <ProductImages product={product} onChange={onChange} />
            <ProductDayLimits productId={product.id} usual={product.dailyLimit} />
          </>
        )}
      </Space>
    </Drawer>
  );
}
