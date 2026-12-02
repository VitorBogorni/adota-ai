import { defineConfig, devices } from '@playwright/test';

// Sobe a API (porta 3334), o app (5174) e o build da PWA (5175). Chrome emulando um Pixel 7.
// Se essas portas já estiverem em uso na máquina, troque pelas variáveis:
//   E2E_PORTA_API=3391 E2E_PORTA_APP=5191 E2E_PORTA_PWA=5192 npm run e2e
const PORTA_API = process.env.E2E_PORTA_API ?? '3334';
const PORTA_APP = process.env.E2E_PORTA_APP ?? '5174';
const PORTA_PWA = process.env.E2E_PORTA_PWA ?? '5175';
const API = `http://localhost:${PORTA_API}`;
const APP = `http://localhost:${PORTA_APP}`;
const APP_PWA = `http://localhost:${PORTA_PWA}`;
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
      // ADMIN_SENHA: a mesma de e2e/apoio.ts (conta de administrador dos testes).
      env: { PORTA: PORTA_API, ATRASO_MS: '150', DADOS_DIR: '../api/dados-e2e', ADMIN_SENHA: 'Admin-e2e-2026' },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // --bypass-lock: o Vite 8 recusa um 2º servidor do mesmo projeto (ex.: npm run app aberto).
      command: `npx vite --port ${PORTA_APP} --strictPort --bypass-lock`,
      url: APP,
      env: ENV_APP,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Build separado (dist-e2e) para não misturar com o dist do APK.
      command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${PORTA_PWA} --strictPort --bypass-lock`,
      url: APP_PWA,
      env: ENV_APP,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
