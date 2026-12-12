import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/convex-backend/ems/**/*.test.ts",
      "apps/callready-web/features/ems/**/*.test.ts",
    ],
  },
});
