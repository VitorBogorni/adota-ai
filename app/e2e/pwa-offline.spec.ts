// Depois do primeiro acesso, a versão web abre sem rede.
// Roda contra o build de produção (porta 5175), que registra o service worker.

import { expect, test } from '@playwright/test';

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
