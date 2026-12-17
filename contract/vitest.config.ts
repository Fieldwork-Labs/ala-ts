import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Live ALA requests: kept out of the normal test run, run on purpose only.
export default defineConfig({
  test: {
    environment: "node",
    root: fileURLToPath(new URL("..", import.meta.url)),
    include: ["contract/*.contract.ts"],
  },
})
