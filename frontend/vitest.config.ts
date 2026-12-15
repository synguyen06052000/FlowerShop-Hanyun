process.env.TZ = "America/New_York";

import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      globals: true,
      // Test điền cả form mất vài giây khi các file chạy song song; 5s mặc định quá sát.
      testTimeout: 30_000, // Ant Design dựng chậm trong jsdom khi nhiều file chạy song song
    },
  }),
);
