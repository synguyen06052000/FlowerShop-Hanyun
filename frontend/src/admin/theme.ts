import type { ThemeConfig } from "antd";

/** Token màu và chữ lấy từ mockup `docs/UI/ban-cuoi/*_admin_hanyun`. */
export const adminTheme: ThemeConfig = {
  token: {
    colorPrimary: "#A64F70",
    colorInfo: "#426CA8",
    colorSuccess: "#287A50",
    colorWarning: "#B66A25",
    colorError: "#BA4148",
    colorLink: "#A64F70",
    colorText: "#49363D",
    colorTextHeading: "#49363D",
    colorTextSecondary: "#7D6870",
    colorTextDescription: "#7D6870",
    colorBorder: "#D9A8B9",
    colorBorderSecondary: "#E6C6D1",
    colorBgLayout: "#FFF8FA",
    fontFamily: "'Commissioner Variable', sans-serif",
    fontFamilyCode: "'Source Code Pro', monospace",
    borderRadius: 4,
    borderRadiusLG: 4,
    fontSizeHeading1: 20,
    lineHeightHeading1: 1.4,
  },
  components: {
    // Nút chính của mockup là nền hồng nhạt chữ đậm, không phải màu nhấn.
    Button: { colorPrimary: "#FADCE6", colorPrimaryHover: "#F4BFD0", colorPrimaryActive: "#F4BFD0", primaryColor: "#49363D", primaryShadow: "none" },
    Layout: { headerBg: "#FFFFFF", siderBg: "#FFFFFF", bodyBg: "#FFF8FA" },
    Menu: { itemColor: "#7D6870", itemSelectedBg: "#F8EEF1", itemSelectedColor: "#A64F70", activeBarBorderWidth: 0 },
    Table: { headerBg: "#FFF8FA", headerColor: "#7D6870" },
  },
};
