import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { Navigate, useNavigate } from "react-router";
import { describeError } from "../api/errors";
import { useAdmin, useLogin } from "./useAdmin";

export default function LoginPage() {
  const me = useAdmin();
  const login = useLogin();
  const navigate = useNavigate();

  if (me.data?.isAdmin) return <Navigate to="/admin/dashboard" replace />;

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <Card style={{ width: 380, maxWidth: "100%" }}>
        <Typography.Title level={1} style={{ fontSize: 22, marginTop: 0 }}>
          Đăng nhập quản trị
        </Typography.Title>
        <Form
          layout="vertical"
          requiredMark={false}
          onFinish={(values: { email: string; password: string }) =>
            login.mutate(values, { onSuccess: () => navigate("/admin/dashboard", { replace: true }) })
          }
        >
          <Form.Item label="Email" name="email" rules={[{ required: true, message: "Vui lòng nhập email." }]}>
            <Input type="email" autoComplete="username" />
          </Form.Item>
          <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, message: "Vui lòng nhập mật khẩu." }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          {login.isError && <Alert type="error" showIcon title={describeError(login.error)} style={{ marginBottom: 16 }} />}
          <Button type="primary" htmlType="submit" block loading={login.isPending}>
            Đăng nhập
          </Button>
        </Form>
      </Card>
    </div>
  );
}
