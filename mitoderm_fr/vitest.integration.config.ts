import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["integration/**/*.test.tsx"],
    maxWorkers: 1,
    testTimeout: 15000,
  },
}));
