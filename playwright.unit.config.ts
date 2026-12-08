import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/*-calculations.spec.ts", "**/*-service.spec.ts", "**/*-rows.spec.ts"],
  reporter: "list",
  fullyParallel: true,
});
