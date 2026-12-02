// Depois do primeiro acesso, a versão web abre sem rede; versão nova não quebra o offline.
// Roda contra o build de produção (porta 5175), que registra o service worker.

import { expect, test } from '@playwright/test';
import { execSync } from 'node:child_process';

import { API, entrarSemTela, loginNaApi } from './apoio';

// Logado como administrador (vê os pets de exemplo). A sessão fica no aparelho, então
// o app abre logado também sem rede.
test.beforeEach(async ({ page, request }) => {
  await entrarSemTela(page, await loginNaApi(request));
});

test('PWA: depois do primeiro acesso, o app abre sem rede', async ({ page, context }) => {
  await page.goto('/pets');
  await expect(page.getByTestId('pet-8')).toBeVisible();
  // Espera o service worker terminar de guardar os arquivos e assumir a página.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  // Prova de que está mesmo sem rede: um arquivo que não está no cache falha.
  const semRede = await page.evaluate(() =>
    fetch(`/nao-guardado-${Date.now()}.txt`).then(
      () => false,
      () => true,
    ),
  );
  expect(semRede).toBe(true);

  await page.reload();
  // A casca do app abre do cache; os dados dependem da API, e a tela explica a falha.
  await expect(page.locator('ion-tab-button', { hasText: 'Cadastrar' })).toBeVisible();
  await expect(page.getByText('Não foi possível carregar os pets')).toBeVisible();
  await page.locator('ion-tab-button', { hasText: 'Cadastrar' }).click();
  await expect(page.locator('#campo-nome input')).toBeVisible();

  await context.setOffline(false);
});

test('PWA: versão nova espera, avisa e só assume no "Atualizar"; offline nunca mistura versões', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  const cachesDoApp = () =>
    page.evaluate(async () => (await caches.keys()).filter((nome) => nome.startsWith('adota-ai-')));

  await page.goto('/pets');
  await expect(page.getByTestId('pet-8')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const [cacheV1] = await cachesDoApp();
  expect(cacheV1).toBeDefined();

  // Publica uma versão nova. O build apaga do servidor os arquivos da versão antiga,
  // como acontece num deploy de verdade.
  execSync('npx vite build --outDir dist-e2e --emptyOutDir', {
    cwd: process.cwd(),
    env: { ...process.env, VITE_API_URL: API, VITE_INTERVALO_FILA_MS: '3600000' },
    stdio: 'ignore',
  });

  // Com rede, o navegador acha o sw.js novo: ele guarda a versão nova inteira e espera.
  await page.reload();
  await expect(page.locator('ion-toast')).toContainText('Nova versão do Adota Aí disponível.');
  await expect.poll(cachesDoApp).toHaveLength(2);

  // Sem rede, antes de atualizar: a página abre com o HTML e o JS da MESMA versão
  // (a antiga, que continua inteira no cache), e não em branco.
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('ion-tab-button', { hasText: 'Cadastrar' })).toBeVisible();
  await page.locator('ion-tab-button', { hasText: 'Cadastrar' }).click();
  await expect(page.locator('#campo-nome input')).toBeVisible();
  await context.setOffline(false);

  // A pessoa toca em Atualizar: a versão nova assume, a página recarrega e o cache antigo some.
  await page.goto('/pets');
  const atualizar = page.locator('ion-toast').getByRole('button', { name: 'Atualizar' });
  await expect(atualizar).toBeVisible();
  await Promise.all([page.waitForEvent('load'), atualizar.click()]);
  await expect.poll(cachesDoApp).toHaveLength(1);
  expect((await cachesDoApp())[0]).not.toBe(cacheV1);

  // E a versão nova também abre sem rede.
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('ion-tab-button', { hasText: 'Cadastrar' })).toBeVisible();
  await context.setOffline(false);
});
