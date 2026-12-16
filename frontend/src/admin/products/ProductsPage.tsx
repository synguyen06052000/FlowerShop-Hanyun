import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Col, Input, Row, Space, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { listCategories, listProducts, type AdminProduct } from "../api/catalog";
import { describeError } from "../api/errors";
import CategoriesPanel from "./CategoriesPanel";
import ProductDrawer from "./ProductDrawer";

/** "Hoa Họa Mi" → "hoa hoa mi", để tìm không cần gõ dấu. */
const plain = (text: string): string =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/gi, "d").toLowerCase();

/** 650000 → "650k". */
const shortPrice = (price: number): string => `${(price / 1000).toLocaleString("vi-VN")}k`;

const MUTED = { fontSize: 12, color: "#7D6870" };

/** Sản phẩm và danh mục chung một trang; `/admin/danh-muc` cũng mở trang này. */
export default function ProductsPage() {
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: listProducts });
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: listCategories });
  const [search, setSearch] = useState("");
  // `null` là đang thêm mới; `undefined` là đóng.
  const [editing, setEditing] = useState<AdminProduct | null | undefined>(undefined);

  const all = products.data ?? [];
  const needle = plain(search.trim());
  const shown = needle ? all.filter((p) => plain(p.name).includes(needle)) : all;
  const names = new Map((categories.data ?? []).map((c) => [c.id, c.name]));
  let counts: Map<number, number> | undefined;
  if (products.data) {
    counts = new Map();
    for (const id of all.flatMap((p) => p.categoryIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <Typography.Title level={1} style={{ margin: 0 }}>
          Sản phẩm &amp; Danh mục
        </Typography.Title>
        <Button type="primary" onClick={() => setEditing(null)}>
          + Thêm bó hoa mới
        </Button>
      </div>
      {products.isError && (
        <Alert type="error" showIcon title={describeError(products.error)} action={<Button onClick={() => void products.refetch()}>Thử lại</Button>} />
      )}
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={17}>
          <Card
            size="small"
            title={products.data ? `Mẫu hoa bó (${all.length} sản phẩm)` : "Mẫu hoa bó"}
            extra={<Input aria-label="Tìm tên bó hoa" placeholder="Tìm tên bó hoa..." value={search} onChange={(e) => setSearch(e.target.value)} allowClear />}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              size="small"
              loading={products.isPending}
              rowKey="id"
              pagination={false}
              scroll={{ x: 640 }}
              dataSource={shown}
              columns={[
                {
                  title: "Bó hoa & Loại hoa",
                  render: (_, p: AdminProduct) => (
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      {p.images[0] ? (
                        <img src={p.images[0].url} alt="" width={40} height={48} style={{ objectFit: "cover", borderRadius: 4 }} />
                      ) : (
                        <span aria-hidden style={{ width: 40, height: 48, borderRadius: 4, background: "#F8EEF1" }} />
                      )}
                      <div style={{ maxWidth: 130, whiteSpace: "normal" }}>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={MUTED}>{`${p.flowers} • ${p.images.length} ảnh`}</div>
                      </div>
                    </div>
                  ),
                },
                {
                  title: "Danh mục",
                  render: (_, p: AdminProduct) => (
                    <div style={{ ...MUTED, maxWidth: 80, whiteSpace: "normal" }}>{p.categoryIds.map((id) => names.get(id)).filter(Boolean).join(", ") || "—"}</div>
                  ),
                },
                {
                  title: "Kích thước & Giá",
                  render: (_, p: AdminProduct) => (
                    <div style={{ maxWidth: 110, whiteSpace: "normal", fontSize: 12 }}>
                      {p.sizes.map((s) => `${s.name.replace(/^Size /, "")} ${shortPrice(s.price)}`).join(" • ") || "—"}
                    </div>
                  ),
                },
                { title: "Giới hạn/ngày", width: 80, render: (_, p: AdminProduct) => `${p.dailyLimit} bó` },
                {
                  title: "Hiển thị",
                  render: (_, p: AdminProduct) => <Tag color={p.isActive ? "success" : "error"}>{p.isActive ? "Đang hiện" : "Đang ẩn"}</Tag>,
                },
                {
                  title: "Sửa",
                  align: "right",
                  render: (_, p: AdminProduct) => (
                    <Button type="link" size="small" aria-label={`Sửa ${p.name}`} onClick={() => setEditing(p)}>
                      Chỉnh sửa
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={7}>
          <CategoriesPanel counts={counts} />
        </Col>
      </Row>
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
