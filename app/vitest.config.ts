import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // `server-only` throws outside Next's server bundle; it's a no-op in tests.
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
      // Next request APIs are no-ops outside a Next server.
      "next/server": path.resolve(__dirname, "tests/stubs/next-server.ts"),
      "next/cache": path.resolve(__dirname, "tests/stubs/next-cache.ts"),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
