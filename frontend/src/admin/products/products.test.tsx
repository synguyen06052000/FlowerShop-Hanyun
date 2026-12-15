import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { installFakeAdminApi, renderAdmin, reply, signedIn } from "@/test/fakeAdminApi";

const CATEGORIES = [
  { id: 1, slug: "sinh-nhat", name: "Sinh nhật", is_hidden: false },
  { id: 2, slug: "cam-on", name: "Cảm ơn", is_hidden: true },
];

const product = (over: Record<string, unknown> = {}) => ({
  id: 7,
  slug: "hong-pastel",
  name: "Hồng Pastel",
  flowers: "Hồng, Cúc",
  description: "Nhẹ nhàng",
  is_active: true,
  daily_limit: 5,
  category_ids: [1],
  sizes: [
    { id: "nho", name: "Size Nhỏ", price: 480000, note: "15 cành" },
    { id: "vua", name: "Size Vừa", price: 650000, note: "" },
  ],
  images: [{ id: 11, url: "http://localhost:8000/media/products/a.jpg" }],
  created_at: "2099-01-01T00:00:00+07:00",
  ...over,
});

const base = (products = [product()], extra: Parameters<typeof installFakeAdminApi>[0] = {}) =>
  installFakeAdminApi({
    ...signedIn(),
    "GET /admin/products": () => products,
    "GET /admin/categories": () => CATEGORIES,
    "GET /admin/products/:id/days": () => [],
    ...extra,
  });

const open = async (user: ReturnType<typeof renderAdmin>["user"], name = "Sửa Hồng Pastel") => {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
};

test("lists every product, hidden ones included, with what the shop needs", async () => {
  base([product(), product({ id: 8, name: "Cúc Họa Mi", is_active: false, sizes: [{ id: "lon", name: "Size Lớn", price: 890000, note: "" }], images: [] })]);
  renderAdmin("/admin/san-pham");
  const row = (await screen.findByText("Hồng Pastel")).closest("tr")!;
  expect(row).toHaveTextContent("480.000đ");
  expect(row).toHaveTextContent("Đang bán");
  const hidden = screen.getByText("Cúc Họa Mi").closest("tr")!;
  expect(hidden).toHaveTextContent("Đang ẩn");
  expect(hidden).toHaveTextContent("890.000đ");
});

test("adds a product with sizes and sends every field", async () => {
  const api = base([], { "POST /admin/products": ({ body }) => product({ ...body, id: 9, images: [] }) });
  const { user } = renderAdmin("/admin/san-pham");
  await user.click(await screen.findByRole("button", { name: "Thêm mẫu hoa" }));
  const drawer = await screen.findByRole("dialog");
  await user.type(within(drawer).getByLabelText("Tên mẫu hoa"), "  Tulip Phấn  ");
  await user.type(within(drawer).getByLabelText("Các loại hoa"), "Tulip");
  await user.click(await within(drawer).findByRole("checkbox", { name: "Sinh nhật" }));
  await user.click(within(drawer).getByRole("checkbox", { name: "Bán Size Vừa" }));
  await user.type(within(drawer).getByLabelText("Giá Size Vừa"), "650000");
  await user.click(within(drawer).getByRole("button", { name: "Lưu mẫu hoa" }));
  await waitFor(() => expect(api.last("POST", "/admin/products")).toBeDefined());
  expect(api.last("POST", "/admin/products")!.body).toEqual({
    name: "Tulip Phấn",
    flowers: "Tulip",
    description: "",
    category_ids: [1],
    sizes: [{ id: "vua", price: 650000, note: "" }],
    daily_limit: 5,
    is_active: true,
  });
  // Lưu xong, ngăn kéo ở lại mẫu vừa tạo để tải ảnh.
  expect(await screen.findByText("Sửa Tulip Phấn")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Ảnh" })).toBeInTheDocument();
});

test("asks for the missing basics and at least one size, and sends nothing", async () => {
  const api = base([]);
  const { user } = renderAdmin("/admin/san-pham");
  await user.click(await screen.findByRole("button", { name: "Thêm mẫu hoa" }));
  const drawer = await screen.findByRole("dialog");
  await user.click(within(drawer).getByRole("button", { name: "Lưu mẫu hoa" }));
  expect(await within(drawer).findByText("Vui lòng nhập tên.")).toBeInTheDocument();
  expect(within(drawer).getByText("Vui lòng nhập các loại hoa.")).toBeInTheDocument();
  await user.type(within(drawer).getByLabelText("Tên mẫu hoa"), "A");
  await user.type(within(drawer).getByLabelText("Các loại hoa"), "B");
  await user.click(within(drawer).getByRole("button", { name: "Lưu mẫu hoa" }));
  expect(await within(drawer).findByText("Chọn ít nhất một kích thước.")).toBeInTheDocument();
  expect(api.calls.some((c) => c.method === "POST" && c.path === "/admin/products")).toBe(false);
});

test("editing keeps a hidden product hidden and sends every field with PUT", async () => {
  const api = base([product({ is_active: false })], { "PUT /admin/products/:id": ({ body }) => product({ ...body, is_active: body.is_active }) });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  expect(within(drawer).getByRole("switch")).not.toBeChecked();
  const name = within(drawer).getByLabelText("Tên mẫu hoa");
  await user.clear(name);
  await user.type(name, "Hồng Pastel Mới");
  await user.click(within(drawer).getByRole("button", { name: "Lưu mẫu hoa" }));
  await waitFor(() => expect(api.last("PUT", "/admin/products/7")).toBeDefined());
  expect(api.last("PUT", "/admin/products/7")!.body).toEqual({
    name: "Hồng Pastel Mới",
    flowers: "Hồng, Cúc",
    description: "Nhẹ nhàng",
    category_ids: [1],
    sizes: [
      { id: "nho", price: 480000, note: "15 cành" },
      { id: "vua", price: 650000, note: "" },
    ],
    daily_limit: 5,
    is_active: false,
  });
});

test("a refusal from the server is shown word for word", async () => {
  base([product()], { "PUT /admin/products/:id": () => reply(422, { detail: "Danh mục không tồn tại" }) });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  await user.click(within(drawer).getByRole("button", { name: "Lưu mẫu hoa" }));
  expect(await within(drawer).findByRole("alert")).toHaveTextContent("Danh mục không tồn tại");
});

test("uploads an image and shows it", async () => {
  const api = base([product()], {
    "POST /admin/products/:id/images": () => ({ id: 12, url: "http://localhost:8000/media/products/b.jpg" }),
  });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  const file = new File(["x"], "hoa.png", { type: "image/png" });
  await user.upload(within(drawer).getByLabelText(/Tải ảnh lên/), file);
  await waitFor(() => expect(api.last("POST", "/admin/products/7/images")).toBeDefined());
  expect(api.last("POST", "/admin/products/7/images")!.body).toBeInstanceOf(FormData);
  expect(await within(drawer).findByText("Ảnh (2/8)")).toBeInTheDocument();
});

test("a wrong type or too large image shows the server's reason", async () => {
  base([product()], { "POST /admin/products/:id/images": () => reply(422, { detail: "Chỉ nhận ảnh JPG, PNG hoặc WebP" }) });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  fireEvent.change(within(drawer).getByLabelText(/Tải ảnh lên/), { target: { files: [new File(["x"], "a.gif", { type: "image/gif" })] } });
  expect(await within(drawer).findByRole("alert")).toHaveTextContent("Chỉ nhận ảnh JPG, PNG hoặc WebP");
});

test("with 8 images the upload is closed", async () => {
  const eight = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, url: `http://localhost:8000/media/products/${i}.jpg` }));
  base([product({ images: eight })]);
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  expect(within(drawer).getByText(/Đã đủ 8 ảnh/)).toBeInTheDocument();
  expect(within(drawer).queryByLabelText(/Tải ảnh lên/)).not.toBeInTheDocument();
});

test("deletes an image", async () => {
  const api = base([product()], { "DELETE /admin/products/:id/images/:imageId": () => undefined });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  await user.click(within(drawer).getByRole("button", { name: "Xóa ảnh 1" }));
  await waitFor(() => expect(api.last("DELETE", "/admin/products/7/images/11")).toBeDefined());
  expect(await within(drawer).findByText("Ảnh (0/8)")).toBeInTheDocument();
});

test("sets and removes a per-day limit", async () => {
  let days = [{ date: "2099-02-14", limit: 2 }];
  const api = base([product()], {
    "GET /admin/products/:id/days": () => days,
    "PUT /admin/products/:id/days/:day": ({ params, body }) => {
      days = [...days.filter((d) => d.date !== params.day), { date: params.day, limit: body.limit }];
      return { date: params.day, limit: body.limit };
    },
    "DELETE /admin/products/:id/days/:day": ({ params }) => {
      days = days.filter((d) => d.date !== params.day);
    },
  });
  const { user } = renderAdmin("/admin/san-pham");
  const drawer = await open(user);
  expect(await within(drawer).findByText("14/02/2099")).toBeInTheDocument();
  await user.click(within(drawer).getByRole("button", { name: "Lưu giới hạn ngày" }));
  expect(await within(drawer).findByText("Vui lòng chọn ngày.")).toBeInTheDocument();
  fireEvent.change(within(drawer).getByLabelText("Ngày giao"), { target: { value: "2099-02-20" } });
  const qty = within(drawer).getByLabelText("Số bó tối đa");
  await user.clear(qty);
  await user.type(qty, "0");
  await user.click(within(drawer).getByRole("button", { name: "Lưu giới hạn ngày" }));
  await waitFor(() => expect(api.last("PUT", "/admin/products/7/days/2099-02-20")?.body).toEqual({ limit: 0 }));
  expect(await within(drawer).findByText("20/02/2099")).toBeInTheDocument();
  await user.click(within(drawer).getByRole("button", { name: "Bỏ giới hạn 14/02/2099" }));
  await waitFor(() => expect(api.last("DELETE", "/admin/products/7/days/2099-02-14")).toBeDefined());
  await waitFor(() => expect(within(drawer).queryByText("14/02/2099")).not.toBeInTheDocument());
});

test("categories: add, hide and delete, with the server's reason when it refuses", async () => {
  let list = [...CATEGORIES];
  const api = installFakeAdminApi({
    ...signedIn(),
    "GET /admin/categories": () => list,
    "POST /admin/categories": ({ body }) => {
      const created = { id: 3, slug: "moi", name: body.name, is_hidden: false };
      list = [...list, created];
      return created;
    },
    "PATCH /admin/categories/:id": ({ params, body }) => {
      list = list.map((c) => (String(c.id) === params.id ? { ...c, is_hidden: body.is_hidden } : c));
      return list.find((c) => String(c.id) === params.id);
    },
    "DELETE /admin/categories/:id": () => reply(409, { detail: "Danh mục còn sản phẩm, chỉ có thể ẩn" }),
  });
  const { user } = renderAdmin("/admin/danh-muc");
  await screen.findByText("Sinh nhật");
  await user.type(screen.getByLabelText("Tên danh mục mới"), "Kỷ niệm");
  await user.click(screen.getByRole("button", { name: "Thêm danh mục" }));
  expect(await screen.findByText("Kỷ niệm")).toBeInTheDocument();
  expect(api.last("POST", "/admin/categories")!.body).toEqual({ name: "Kỷ niệm" });

  await user.click(screen.getByRole("switch", { name: "Hiển thị Sinh nhật" }));
  await waitFor(() => expect(api.last("PATCH", "/admin/categories/1")?.body).toEqual({ is_hidden: true }));

  await user.click(screen.getByRole("button", { name: "Xóa Sinh nhật" }));
  await user.click(await screen.findByRole("button", { name: "Xác nhận xóa" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Danh mục còn sản phẩm, chỉ có thể ẩn");
});
