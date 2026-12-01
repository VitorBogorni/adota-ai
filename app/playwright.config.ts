import { defineConfig, devices } from '@playwright/test';

// Sobe a API (porta 3334), o app (5174) e o build da PWA (5175). Chrome emulando um Pixel 7.
const API = 'http://localhost:3334';
const APP = 'http://localhost:5174';
const APP_PWA = 'http://localhost:5175';
const ENV_APP = { VITE_API_URL: API, VITE_INTERVALO_FILA_MS: '3600000' };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: APP,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'Celular (Chrome)',
      testIgnore: /pwa-offline/,
      use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL ?? 'chrome' },
    },
    {
      name: 'PWA offline (build)',
      testMatch: /pwa-offline/,
      use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL ?? 'chrome', baseURL: APP_PWA },
    },
  ],
  webServer: [
    {
      command: 'node ../api/server.js --reset',
      url: `${API}/health`,
      env: { PORTA: '3334', ATRASO_MS: '150', DADOS_DIR: '../api/dados-e2e' },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // --bypass-lock: o Vite 8 recusa um 2º servidor do mesmo projeto (ex.: npm run app aberto).
      command: 'npx vite --port 5174 --strictPort --bypass-lock',
      url: APP,
      env: ENV_APP,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Build separado (dist-e2e) para não misturar com o dist do APK.
      command:
        'npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 5175 --strictPort',
      url: APP_PWA,
      env: ENV_APP,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
