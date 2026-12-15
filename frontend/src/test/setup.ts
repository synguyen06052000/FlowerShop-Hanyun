import "@testing-library/jest-dom/vitest";
import { installFakeApi } from "./fakeApi";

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
