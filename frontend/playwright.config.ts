import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", launchOptions: { executablePath: process.env.CHROME_PATH || undefined } },
  webServer: process.env.BASE_URL ? undefined : [
    { command: "npm run dev", cwd: "../backend", url: "http://localhost:4000/health", reuseExistingServer: true },
    { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
  ],
});
