import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { installFakeApi } from "./fakeApi";

// Ant Design dựng chậm ở lần đầu trong jsdom, nhất là khi nhiều file test chạy song song.
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => installFakeApi());

// jsdom không cài scrollTo; ScrollRestoration gọi nó mỗi lần chuyển trang.
if (typeof window !== "undefined") window.scrollTo = () => {};

// jsdom không có matchMedia; Ant Design dùng nó cho các điểm ngắt (Sider, Grid).
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// Bảng và ngăn kéo của Ant Design đo kích thước bằng ResizeObserver, jsdom không có.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
