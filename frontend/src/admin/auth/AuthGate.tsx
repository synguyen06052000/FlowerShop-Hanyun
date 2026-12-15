import { Button, Result, Spin } from "antd";
import { Navigate, Outlet } from "react-router";
import { describeError } from "../api/errors";
import { useAdmin, useLogout } from "./useAdmin";

/** Mọi trang quản trị (trừ đăng nhập) đi qua đây: chưa đăng nhập hoặc không phải admin thì không thấy gì. */
export default function AuthGate() {
  const me = useAdmin();
  const logout = useLogout();

  if (me.isPending) return <Spin fullscreen />;
  if (me.isError) {
    return (
      <Result
        status="error"
        title="Không tải được thông tin đăng nhập"
        subTitle={describeError(me.error)}
        extra={<Button onClick={() => void me.refetch()}>Thử lại</Button>}
      />
    );
  }
  if (me.data === null) return <Navigate to="/admin/dang-nhap" replace />;
  if (!me.data.isAdmin) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập khu vực quản trị."
        extra={<Button onClick={() => logout.mutate()}>Đăng xuất</Button>}
      />
    );
  }
  return <Outlet />;
}
