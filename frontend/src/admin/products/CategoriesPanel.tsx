import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Input, Popconfirm, Space, Spin } from "antd";
import { useState } from "react";
import { createCategory, deleteCategory, listCategories, renameCategory, setCategoryHidden, type AdminCategory } from "../api/catalog";
import { describeError } from "../api/errors";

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

/** `counts` là số sản phẩm của từng danh mục, `undefined` khi chưa tải xong. */
export default function CategoriesPanel({ counts }: { counts: Map<number, number> | undefined }) {
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: listCategories });
  // `null` là đóng ô thêm.
  const [adding, setAdding] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);
  const [error, setError] = useState("");

  const add = useAction((name: string) => createCategory(name), setError, () => setAdding(null));
  const rename = useAction(({ id, name }: { id: number; name: string }) => renameCategory(id, name), setError, () => setRenaming(null));
  const hide = useAction(({ id, hidden }: { id: number; hidden: boolean }) => setCategoryHidden(id, hidden), setError);
  const remove = useAction((id: number) => deleteCategory(id), setError);

  const row = (c: AdminCategory) => {
    const count = counts?.get(c.id) ?? 0;
    return (
      <li key={c.id} style={{ borderTop: "1px solid #D9A8B9", padding: "8px 0" }}>
        {renaming?.id === c.id ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming.name.trim()) rename.mutate({ id: c.id, name: renaming.name.trim() });
            }}
          >
            <Space.Compact style={{ width: "100%" }}>
              <Input autoFocus aria-label={`Tên mới của ${c.name}`} value={renaming.name} maxLength={80} onChange={(e) => setRenaming({ id: c.id, name: e.target.value })} />
              <Button htmlType="submit" loading={rename.isPending}>
                Lưu
              </Button>
              <Button onClick={() => setRenaming(null)}>Bỏ</Button>
            </Space.Compact>
          </form>
        ) : (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div>
              <div style={{ fontWeight: 600 }}>{c.isHidden ? `${c.name} (Tạm ẩn)` : c.name}</div>
              <div style={{ fontSize: 12, color: "#7D6870" }}>{counts ? `${count} sản phẩm` : "…"}</div>
            </div>
            <Space size={0}>
              <Button type="link" size="small" aria-label={`Đổi tên ${c.name}`} onClick={() => setRenaming({ id: c.id, name: c.name })}>
                Sửa
              </Button>
              <Button type="link" size="small" aria-label={`${c.isHidden ? "Hiện" : "Ẩn"} ${c.name}`} onClick={() => hide.mutate({ id: c.id, hidden: !c.isHidden })}>
                {c.isHidden ? "Hiện" : "Ẩn"}
              </Button>
              <Popconfirm
                title={`Xóa danh mục "${c.name}"?`}
                okText="Xác nhận xóa"
                cancelText="Giữ lại"
                okButtonProps={{ danger: true }}
                onConfirm={() => remove.mutate(c.id)}
                disabled={!counts || count > 0}
              >
                <Button type="link" size="small" aria-label={`Xóa ${c.name}`} disabled={!counts || count > 0}>
                  Xóa
                </Button>
              </Popconfirm>
            </Space>
          </div>
        )}
      </li>
    );
  };

  return (
    <Card
      size="small"
      title="Danh mục hoa"
      extra={
        <Button type="link" size="small" onClick={() => setAdding("")}>
          + Thêm
        </Button>
      }
    >
      <p style={{ margin: "0 0 12px", fontSize: 12, color: "#7D6870" }}>
        Danh mục đang có sản phẩm chỉ hỗ trợ <b>Ẩn</b>, không cho phép xóa để giữ nguyên lịch sử đơn hàng.
      </p>
      {adding !== null && (
        <form
          style={{ marginBottom: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (adding.trim()) add.mutate(adding.trim());
          }}
        >
          <Space.Compact style={{ width: "100%" }}>
            <Input autoFocus aria-label="Tên danh mục mới" placeholder="Tên danh mục mới" value={adding} onChange={(e) => setAdding(e.target.value)} maxLength={80} />
            <Button type="primary" htmlType="submit" loading={add.isPending}>
              Thêm danh mục
            </Button>
          </Space.Compact>
        </form>
      )}
      {error && <Alert type="error" showIcon title={error} />}
      {categories.isError && (
        <Alert type="error" showIcon title={describeError(categories.error)} action={<Button onClick={() => void categories.refetch()}>Thử lại</Button>} />
      )}
      {categories.isPending && <Spin />}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{(categories.data ?? []).map(row)}</ul>
    </Card>
  );
}
