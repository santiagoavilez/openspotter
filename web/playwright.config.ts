import { defineConfig, devices } from "@playwright/test";

declare const process: { platform: string }; // the project has no Node types

// Not localhost: it has two addresses, and Firefox sometimes tried the one with no server.
const url = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // not *.test.ts: those are Vitest's
  forbidOnly: true,
  use: { baseURL: url },
  // The built page, because the policy that blocks the network only exists there.
  webServer: {
    command: "npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url,
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "android", use: devices["Pixel 7"] }, // most coaches use a phone
    { name: "firefox", use: devices["Desktop Firefox"] },
    // Playwright's WebKit for Windows plays no video.
    ...(process.platform === "win32"
      ? []
      : [
          { name: "webkit", use: devices["Desktop Safari"] },
          { name: "iphone", use: devices["iPhone 15"] },
        ]),
  ],
});
