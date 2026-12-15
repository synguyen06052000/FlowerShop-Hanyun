import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Image, Space, Typography } from "antd";
import { useState } from "react";
import { deleteImage, uploadImage, type AdminProduct } from "../api/catalog";
import { describeError } from "../api/errors";

export const MAX_IMAGES = 8;

type Props = { product: AdminProduct; onChange: (product: AdminProduct) => void };

export default function ProductImages({ product, onChange }: Props) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const done = (images: AdminProduct["images"]) => {
    setError("");
    onChange({ ...product, images });
    void client.invalidateQueries({ queryKey: ["admin", "products"] });
  };
  const upload = useMutation({
    mutationFn: (file: File) => uploadImage(product.id, file),
    onSuccess: (image) => done([...product.images, image]),
    onError: (e) => setError(describeError(e)),
  });
  const remove = useMutation({
    mutationFn: (imageId: number) => deleteImage(product.id, imageId),
    onSuccess: (_, imageId) => done(product.images.filter((image) => image.id !== imageId)),
    onError: (e) => setError(describeError(e)),
  });
  const full = product.images.length >= MAX_IMAGES;

  return (
    <section aria-label="Ảnh">
      <Typography.Title level={2} style={{ fontSize: 16 }}>
        Ảnh ({product.images.length}/{MAX_IMAGES})
      </Typography.Title>
      <Space orientation="vertical" style={{ width: "100%" }}>
        {error && <Alert type="error" showIcon title={error} />}
        <Space wrap>
          {product.images.map((image, index) => (
            <Space key={image.id} orientation="vertical" size={4}>
              <Image src={image.url} width={96} height={96} alt={`Ảnh ${index + 1} của ${product.name}`} style={{ objectFit: "cover" }} />
              <Button size="small" danger loading={remove.isPending && remove.variables === image.id} onClick={() => remove.mutate(image.id)}>
                {`Xóa ảnh ${index + 1}`}
              </Button>
            </Space>
          ))}
        </Space>
        {full ? (
          <Typography.Text type="secondary">Đã đủ {MAX_IMAGES} ảnh, xóa bớt để tải thêm.</Typography.Text>
        ) : (
          <label>
            Tải ảnh lên (JPG, PNG, WebP, tối đa 5 MB){" "}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={upload.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) upload.mutate(file);
              }}
            />
          </label>
        )}
      </Space>
    </section>
  );
}
