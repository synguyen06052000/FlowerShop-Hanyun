import { Link } from "react-router";
import { btnPrimary } from "@/customer/styles";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="font-heading text-3xl font-semibold">Không tìm thấy trang</h1>
      <p className="text-muted-foreground">Đường dẫn không tồn tại hoặc đã thay đổi.</p>
      <Link to="/" className={btnPrimary}>Về trang chủ</Link>
    </div>
  );
}
