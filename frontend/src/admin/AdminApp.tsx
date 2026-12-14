import { StyleProvider } from "@ant-design/cssinjs";
import { ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import AdminLayout from "./AdminLayout";

export default function AdminApp() {
  // `layer` đưa CSS của antd vào @layer antd (thứ tự khai báo ở index.css).
  return (
    <StyleProvider layer>
      <ConfigProvider locale={viVN}>
        <AdminLayout />
      </ConfigProvider>
    </StyleProvider>
  );
}
