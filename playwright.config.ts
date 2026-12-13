import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4178',
    viewport: { width: 375, height: 812 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'mobile-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 }, hasTouch: true } }],
  webServer: {
    command: 'npm run build && npx vite preview --port 4178 --strictPort',
    url: 'http://localhost:4178',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { VITE_CROWD_URL: '' },
  },
});
