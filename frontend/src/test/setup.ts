import "@testing-library/jest-dom/vitest";
import { installFakeApi } from "./fakeApi";

beforeEach(() => installFakeApi());

// jsdom không cài scrollTo; ScrollRestoration gọi nó mỗi lần chuyển trang.
if (typeof window !== "undefined") window.scrollTo = () => {};
