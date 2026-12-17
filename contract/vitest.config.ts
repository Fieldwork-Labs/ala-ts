import { defineConfig } from "vitest/config"

// Live ALA requests: kept out of the normal test run, run on purpose only.
export default defineConfig({
  test: {
    environment: "node",
    root: new URL("..", import.meta.url).pathname,
    include: ["contract/*.contract.ts"],
  },
})
