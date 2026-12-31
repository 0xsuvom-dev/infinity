import { defineConfig } from '@playwright/test';

const PORT = 4179;

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    // A Retina display, which is the target and the harder case for the GPU.
    deviceScaleFactor: 2,
  },
  projects: [
    // Uses the installed Google Chrome, so no separate browser download is needed.
    { name: 'chrome', use: { channel: 'chrome' } },
    // Need `npx playwright install firefox webkit` once. WebKit is Safari's engine, not Safari.
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
});
