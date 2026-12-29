import { defineConfig } from "@playwright/test";

const local = "http://127.0.0.1:4197";
const deployed = process.env.SKILLFORGE_TEST_URL;

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  reporter: "list",
  use: {
    baseURL: deployed || local,
    browserName: "chromium",
    ...(process.env.TEST_BROWSER_CHANNEL
      ? { channel: process.env.TEST_BROWSER_CHANNEL }
      : {}),
    serviceWorkers: "block",
    reducedMotion: "reduce",
    actionTimeout: 8000,
  },
  expect: { timeout: 10000 },
  webServer: deployed
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1 --port 4197 --strictPort",
        url: local,
        reuseExistingServer: false,
      },
});
