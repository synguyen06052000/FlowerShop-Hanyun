import "@testing-library/jest-dom/vitest";

// jsdom không cài scrollTo; ScrollRestoration gọi nó mỗi lần chuyển trang.
if (typeof window !== "undefined") window.scrollTo = () => {};
