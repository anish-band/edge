import { defineConfig, devices } from '@playwright/test';

const mobile = { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 }, hasTouch: true };

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    // Production build, no backend: the game must work fully offline.
    { name: 'offline', testIgnore: /crowd\.spec/, use: { ...mobile, baseURL: 'http://localhost:4178' } },
    // Dev server talking to the seeded local mock backend.
    { name: 'crowd', testMatch: /crowd\.spec/, use: { ...mobile, baseURL: 'http://localhost:4179' } },
  ],
  webServer: [
    {
      command: 'npm run build && npx vite preview --port 4178 --strictPort',
      url: 'http://localhost:4178',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { VITE_CROWD_URL: '' },
    },
    {
      command: 'SEED=1 PORT=8789 npm run crowd:mock',
      url: 'http://localhost:8789/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npx vite --port 4179 --strictPort',
      url: 'http://localhost:4179',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: { VITE_CROWD_URL: 'http://localhost:8789' },
    },
  ],
});
