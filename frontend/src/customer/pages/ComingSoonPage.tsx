import { Link } from "react-router";
import { btnPrimary } from "@/customer/styles";

export default function ComingSoonPage() {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="font-heading text-3xl font-semibold">Đang phát triển</h1>
      <p className="text-muted-foreground">Trang này sẽ có trong đợt cập nhật sau.</p>
      <Link to="/" className={btnPrimary}>Về trang chủ</Link>
    </div>
  );
}
