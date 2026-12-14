import { DatePicker, Layout, Typography } from "antd";

export default function AdminLayout() {
  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Header style={{ display: "flex", alignItems: "center" }}>
        <Typography.Title level={1} style={{ margin: 0, fontSize: 20, color: "#fff" }}>
          Quản trị
        </Typography.Title>
      </Layout.Header>
      <Layout.Content style={{ padding: 24 }}>
        <DatePicker />
      </Layout.Content>
    </Layout>
  );
}
