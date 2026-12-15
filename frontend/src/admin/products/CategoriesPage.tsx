import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Input, Popconfirm, Space, Switch, Table, Typography } from "antd";
import { useState } from "react";
import { describeError } from "../api/errors";
import { createCategory, deleteCategory, listCategories, setCategoryHidden, type AdminCategory } from "../api/catalog";

/** Một thao tác sửa danh mục: xong thì tải lại danh sách, lỗi thì báo nguyên văn lý do của server. */
function useAction<T>(fn: (value: T) => Promise<unknown>, setError: (message: string) => void, after?: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      setError("");
      after?.();
      void client.invalidateQueries({ queryKey: ["admin", "categories"] });
    },
    onError: (e) => setError(describeError(e)),
  });
}

export default function CategoriesPage() {
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: listCategories });
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const add = useAction((value: string) => createCategory(value), setError, () => setName(""));
  const hide = useAction(({ id, hidden }: { id: number; hidden: boolean }) => setCategoryHidden(id, hidden), setError);
  const remove = useAction((id: number) => deleteCategory(id), setError);

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Typography.Title level={1} style={{ margin: 0 }}>
        Danh mục
      </Typography.Title>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) add.mutate(name.trim());
        }}
      >
        <Space.Compact>
          <Input aria-label="Tên danh mục mới" placeholder="Tên danh mục mới" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <Button type="primary" htmlType="submit" loading={add.isPending}>
            Thêm danh mục
          </Button>
        </Space.Compact>
      </form>
      {error && <Alert type="error" showIcon title={error} />}
      {categories.isError && (
        <Alert type="error" showIcon title={describeError(categories.error)} action={<Button onClick={() => void categories.refetch()}>Thử lại</Button>} />
      )}
      <Table
        loading={categories.isPending}
        rowKey="id"
        pagination={false}
        dataSource={categories.data ?? []}
        columns={[
          { title: "Tên", dataIndex: "name" },
          {
            title: "Hiển thị với khách",
            render: (_, c: AdminCategory) => (
              <Switch
                aria-label={`Hiển thị ${c.name}`}
                checked={!c.isHidden}
                onChange={(shown) => hide.mutate({ id: c.id, hidden: !shown })}
              />
            ),
          },
          {
            title: "",
            render: (_, c: AdminCategory) => (
              <Popconfirm
                title={`Xóa danh mục "${c.name}"?`}
                okText="Xác nhận xóa"
                cancelText="Giữ lại"
                okButtonProps={{ danger: true }}
                onConfirm={() => remove.mutate(c.id)}
              >
                <Button danger aria-label={`Xóa ${c.name}`}>
                  Xóa
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
    </Space>
  );
}
