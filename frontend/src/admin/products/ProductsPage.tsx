import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { formatVnd } from "@/shared/format";
import { listProducts, type AdminProduct } from "../api/catalog";
import { describeError } from "../api/errors";
import ProductDrawer from "./ProductDrawer";

export default function ProductsPage() {
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: listProducts });
  // `null` là đang thêm mới; `undefined` là đóng.
  const [editing, setEditing] = useState<AdminProduct | null | undefined>(undefined);

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Space style={{ justifyContent: "space-between", width: "100%" }} wrap>
        <Typography.Title level={1} style={{ margin: 0 }}>
          Sản phẩm
        </Typography.Title>
        <Button type="primary" onClick={() => setEditing(null)}>
          Thêm mẫu hoa
        </Button>
      </Space>
      {products.isError && (
        <Alert type="error" showIcon title={describeError(products.error)} action={<Button onClick={() => void products.refetch()}>Thử lại</Button>} />
      )}
      <Table
        loading={products.isPending}
        rowKey="id"
        pagination={false}
        scroll={{ x: "max-content" }}
        dataSource={products.data ?? []}
        columns={[
          { title: "Tên", dataIndex: "name" },
          {
            title: "Giá từ",
            render: (_, p: AdminProduct) => (p.sizes.length ? formatVnd(Math.min(...p.sizes.map((s) => s.price))) : "—"),
          },
          { title: "Tối đa/ngày", dataIndex: "dailyLimit" },
          { title: "Ảnh", render: (_, p: AdminProduct) => p.images.length },
          { title: "Trạng thái", render: (_, p: AdminProduct) => <Tag color={p.isActive ? "green" : undefined}>{p.isActive ? "Đang bán" : "Đang ẩn"}</Tag> },
          {
            title: "",
            render: (_, p: AdminProduct) => (
              <Button aria-label={`Sửa ${p.name}`} onClick={() => setEditing(p)}>
                Sửa
              </Button>
            ),
          },
        ]}
      />
      {editing !== undefined && (
        <ProductDrawer
          // Thêm xong thì giữ ngăn kéo ở đúng mẫu vừa tạo để tải ảnh.
          key={editing?.id ?? "new"}
          product={editing}
          onClose={() => setEditing(undefined)}
          onChange={setEditing}
        />
      )}
    </Space>
  );
}
