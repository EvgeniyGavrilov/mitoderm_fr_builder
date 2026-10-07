import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(viteConfig, defineConfig({
  test: {
    globals: true, 
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "templates/**/*.test.{ts,tsx}"],
    clearMocks: true,
    restoreMocks: true,
    // Avoid starting a jsdom worker per CPU on machines with many cores.
    maxWorkers: 2,
  },
}));
