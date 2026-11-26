import { defineConfig, devices } from '@playwright/test';

const withApi = process.env.LOGICLAB_E2E_API === '1';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'evidencia/pruebas/navegadores.json' }]],
  use: { baseURL: 'http://127.0.0.1:4173', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    ...(withApi ? [{ command: 'node --env-file-if-exists=.env server/dev.ts', url: 'http://127.0.0.1:8787/api/salud',
      reuseExistingServer: false, env: { NODE_ENV: 'development', APP_ORIGIN: 'http://127.0.0.1:4173' } }] : []),
    { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
  ],
});
