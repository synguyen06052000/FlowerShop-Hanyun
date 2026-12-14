import { Button } from "@/components/ui/button";

/** Thay màn lỗi tiếng Anh mặc định của React Router (lỗi render, chunk tải hỏng). */
export default function RouteError() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Có lỗi xảy ra</h1>
      <p>Trang chưa tải được. Vui lòng kiểm tra mạng rồi tải lại.</p>
      <Button onClick={() => window.location.reload()}>Tải lại</Button>
    </div>
  );
}
