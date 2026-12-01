// Usa o app como o usuário, contra a API de verdade.
// Os testes rodam em ordem e compartilham os dados (a API volta ao seed a cada execução).

import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const API = 'http://localhost:3334';

// APIs públicas das sugestões de raça: respostas fixas, para o teste não depender da internet.
const CORS = { 'Access-Control-Allow-Origin': '*' };
const DOG_CEO = {
  status: 'success',
  message: { australian: ['shepherd'], beagle: [], german: ['shepherd'], labrador: [], retriever: ['golden'] },
};
const CAT_FACT = { data: [{ breed: 'Persian' }, { breed: 'Siamese' }, { breed: 'Bengal' }] };

test.beforeEach(async ({ page }) => {
  await page.route('https://dog.ceo/**', (rota) => rota.fulfill({ json: DOG_CEO, headers: CORS }));
  await page.route('https://catfact.ninja/**', (rota) => rota.fulfill({ json: CAT_FACT, headers: CORS }));
});

async function abrirLista(page: Page) {
  await page.goto('/pets');
  await expect(page.getByTestId('pet-8')).toBeVisible();
}

function campo(page: Page, id: string) {
  return page.locator(`#campo-${id} input, #campo-${id} textarea`).first();
}

async function escolher(page: Page, id: string, opcao: string) {
  await page.locator(`#campo-${id}`).click();
  await page.locator('ion-action-sheet button', { hasText: opcao }).click();
  await expect(page.locator('ion-action-sheet')).toHaveCount(0);
}

async function preencherGato(page: Page, nome: string) {
  await campo(page, 'nome').fill(nome);
  await escolher(page, 'especie', 'Gato');
  await page.getByRole('radio', { name: 'Macho' }).click();
  await escolher(page, 'porte', 'Médio');
  await campo(page, 'idade').fill('1');
  await campo(page, 'dataResgate').fill('2026-11-20');
  await campo(page, 'telefone').fill('51988887777');
  await campo(page, 'descricao').fill('Gato tranquilo, gosta de colo.');
}

async function buscarNaApi(page: Page, nome: string): Promise<unknown[]> {
  return (await page.request.get(`${API}/pets?busca=${encodeURIComponent(nome)}`)).json() as Promise<unknown[]>;
}

test('lista: busca, filtro por situação e por espécie', async ({ page }) => {
  await abrirLista(page);
  await expect(page.locator('.contagem')).toHaveText('8 pets');

  await page.locator('ion-searchbar input').fill('pacoca');
  await expect(page.locator('.contagem')).toHaveText('1 pet com esses filtros');
  await expect(page.getByText('Paçoca')).toBeVisible();
  await page.locator('ion-searchbar input').fill('');

  await page.locator('ion-segment-button', { hasText: 'Adotados' }).click();
  await expect(page.locator('.contagem')).toHaveText('2 pets com esses filtros');

  await page.locator('ion-segment-button', { hasText: 'Disponíveis' }).click();
  await page.locator('ion-chip', { hasText: 'Gatos' }).click();
  await expect(page.locator('.contagem')).toHaveText('2 pets com esses filtros');
  await expect(page.getByText('Luna')).toBeVisible();
  await expect(page.getByText('Nina')).toBeVisible();
});

test('formulário: aponta obrigatórios e regras, depois cadastra (POST)', async ({ page }) => {
  await page.goto('/novo');
  await page.getByRole('button', { name: 'Cadastrar pet' }).click();
  await expect(page.getByTestId('status-envio')).toHaveText('Corrija os 8 campos destacados.');
  await expect(page.getByText('Informe o nome.')).toBeVisible();
  await expect(page.getByText('Escolha a espécie.')).toBeVisible();

  // Regras adicionais: tamanho, formato e intervalo.
  await campo(page, 'nome').fill('B');
  await campo(page, 'idade').fill('31');
  await campo(page, 'telefone').fill('5112');
  await campo(page, 'descricao').fill('curto');
  await campo(page, 'descricao').blur();
  await expect(page.getByText('Use de 2 a 40 caracteres.')).toBeVisible();
  await expect(page.getByText('A idade deve ficar entre 0 e 30 anos.')).toBeVisible();
  await expect(page.getByText(/Telefone inválido/)).toBeVisible();
  await expect(page.getByText(/Use de 10 a 300 caracteres/)).toBeVisible();

  // Preenche certo.
  await campo(page, 'nome').fill('Bidu');
  await escolher(page, 'especie', 'Cachorro');
  await page.getByRole('radio', { name: 'Macho' }).click();
  await escolher(page, 'porte', 'Pequeno');
  await campo(page, 'idade').fill('2');
  await campo(page, 'raca').fill('Beagle');
  await campo(page, 'dataResgate').fill('2026-11-01');
  await campo(page, 'telefone').fill('51999991234');
  await expect(campo(page, 'telefone')).toHaveValue('(51) 99999-1234');
  await campo(page, 'descricao').fill('Muito amigável, adora brincar de bolinha.');

  await page.getByRole('button', { name: 'Cadastrar pet' }).click();
  await expect(page.locator('ion-toast')).toContainText('Bidu foi cadastrado!');
  await expect(page).toHaveURL(/\/pets\/9$/);
  await expect(page.locator('h1', { hasText: 'Bidu' })).toBeVisible();
});

test('detalhe: marca como adotado (PATCH), edita (PUT) e exclui (DELETE) com confirmação', async ({ page }) => {
  await page.goto('/pets/9');
  await expect(page.locator('h1', { hasText: 'Bidu' })).toBeVisible();

  await page.getByRole('button', { name: 'Marcar como adotado' }).click();
  await page.locator('ion-alert button', { hasText: 'Confirmar' }).click();
  await expect(page.locator('ion-toast')).toContainText('Bidu foi adotado!');
  await expect(page.getByRole('button', { name: 'Voltar para disponível' })).toBeVisible();

  await page.getByRole('button', { name: 'Editar cadastro' }).click();
  await expect(page).toHaveURL(/\/pets\/9\/editar$/);
  await expect(campo(page, 'nome')).toHaveValue('Bidu');
  await campo(page, 'nome').fill('Bidu Júnior');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page).toHaveURL(/\/pets\/9$/);
  await expect(page.locator('h1', { hasText: 'Bidu Júnior' })).toBeVisible();

  await page.getByRole('button', { name: 'Excluir cadastro' }).click();
  await expect(page.locator('ion-alert')).toContainText('Excluir Bidu Júnior?');
  await page.locator('ion-alert button', { hasText: 'Excluir' }).click();
  await expect(page.locator('ion-toast').last()).toContainText('Bidu Júnior foi excluído.');
  await expect(page).toHaveURL(/\/pets$/);
  const resposta = await page.request.get(`${API}/pets/9`);
  expect(resposta.status()).toBe(404);
});

test('fila de envio (antes do envio): sem servidor, o cadastro fica no aparelho e vai depois', async ({ page }) => {
  await abrirLista(page);

  // Derruba a comunicação com a API (como se o servidor caísse).
  await page.route(`${API}/**`, (rota) => rota.abort('connectionrefused'));
  await page.reload();
  await expect(page.getByText('Não foi possível carregar os pets')).toBeVisible();
  await expect(page.getByText(/Sem conexão com o servidor/)).toBeVisible();

  // O resto do app continua usável: o cadastro vai para a fila do aparelho.
  await page.locator('ion-tab-button', { hasText: 'Cadastrar' }).click();
  await preencherGato(page, 'Tobias');
  await page.getByRole('button', { name: 'Cadastrar pet' }).click();
  await expect(page.getByTestId('status-envio')).toContainText('Tobias ficou na fila deste aparelho');
  await expect(campo(page, 'nome')).toHaveValue('');
  await expect(page.locator('ion-tab-button', { hasText: 'Pets' }).locator('ion-badge')).toHaveText('1');

  await page.locator('ion-toast').getByRole('button', { name: 'Ver fila' }).click();
  const fila = page.getByTestId('fila-envio');
  await expect(fila).toContainText('Aguardando envio (1)');
  await expect(fila).toContainText('Tobias');

  // Ainda sem servidor: a tentativa falha, é contada, e o cadastro continua guardado.
  await fila.getByRole('button', { name: 'Enviar agora' }).click();
  await expect(fila).toContainText('1 tentativa');

  // O servidor volta.
  await page.unroute(`${API}/**`);
  await fila.getByRole('button', { name: 'Enviar agora' }).click();
  await expect(page.locator('ion-toast').last()).toContainText('Tobias foi enviado ao servidor.');
  await expect(fila).toHaveCount(0);
  await expect(page.locator('ion-tab-button', { hasText: 'Pets' }).locator('ion-badge')).toHaveCount(0);
  await expect(page.locator('ion-item', { hasText: 'Tobias' })).toBeVisible();
  expect(await buscarNaApi(page, 'Tobias')).toHaveLength(1);
});

test('fila de envio (depois do envio): a resposta se perdeu, e o reenvio não duplica', async ({ page, context }) => {
  await page.goto('/novo');
  await page.route(`${API}/pets`, async (rota) => {
    if (rota.request().method() !== 'POST') return rota.continue();
    await rota.fetch(); // o servidor recebe e cria o pet...
    await rota.abort('connectionreset'); // ...mas a resposta não chega ao app
  });
  await preencherGato(page, 'Tico');
  await page.getByRole('button', { name: 'Cadastrar pet' }).click();
  await expect(page.getByTestId('status-envio')).toContainText('Tico ficou na fila deste aparelho');
  expect(await buscarNaApi(page, 'Tico')).toHaveLength(1);

  // A conexão "volta" (evento online): o app reenvia sozinho, com o mesmo idCliente.
  await page.unroute(`${API}/pets`);
  await context.setOffline(true);
  await context.setOffline(false);
  await expect(page.locator('ion-toast').last()).toContainText('Tico foi enviado ao servidor.');
  expect(await buscarNaApi(page, 'Tico')).toHaveLength(1);
});

test('raça: sugere pelas APIs públicas (dog.ceo e catfact.ninja)', async ({ page }) => {
  await page.goto('/novo');
  await escolher(page, 'especie', 'Cachorro');
  const caes = page.getByRole('group', { name: 'Sugestões de raça da dog.ceo' });
  await expect(caes.locator('ion-button').first()).toHaveText('SRD (vira-lata)');

  await campo(page, 'raca').fill('pas');
  await expect(caes.locator('ion-button')).toHaveText(['Pastor Alemão', 'Pastor Australiano']);
  await caes.locator('ion-button', { hasText: 'Pastor Alemão' }).click();
  await expect(campo(page, 'raca')).toHaveValue('Pastor Alemão');
  await expect(caes).toHaveCount(0);

  await escolher(page, 'especie', 'Gato');
  await campo(page, 'raca').fill('per');
  const gatos = page.getByRole('group', { name: 'Sugestões de raça da catfact.ninja' });
  await expect(gatos.locator('ion-button')).toHaveText(['Persa']);
});

test('raça: se a API pública cair, avisa, o campo segue livre e dá para tentar de novo', async ({ page }) => {
  await page.unroute('https://dog.ceo/**');
  await page.route('https://dog.ceo/**', (rota) => rota.abort('internetdisconnected'));
  await page.goto('/novo');
  await escolher(page, 'especie', 'Cachorro');
  await expect(page.getByTestId('sugestoes-raca-erro')).toContainText('Não foi possível acessar a dog.ceo.');
  await campo(page, 'raca').fill('Vira-lata caramelo');
  await expect(campo(page, 'raca')).toHaveValue('Vira-lata caramelo');

  await page.unroute('https://dog.ceo/**');
  await page.route('https://dog.ceo/**', (rota) => rota.fulfill({ json: DOG_CEO, headers: CORS }));
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await campo(page, 'raca').fill('lab');
  await expect(page.getByRole('group', { name: 'Sugestões de raça da dog.ceo' }).locator('ion-button')).toHaveText([
    'Labrador',
  ]);
});

test('rascunho: o cadastro não enviado volta depois de recarregar a página', async ({ page }) => {
  await page.goto('/novo');
  await campo(page, 'nome').fill('Rascunhinho');
  await expect(page.getByText(/Rascunho salvo neste aparelho/)).toBeVisible();
  await page.reload();
  await expect(campo(page, 'nome')).toHaveValue('Rascunhinho');
  await expect(page.locator('ion-toast')).toContainText('Rascunho restaurado');

  // Descartar explicitamente apaga o rascunho.
  await page.getByRole('button', { name: 'Limpar' }).click();
  await page.locator('ion-alert button', { hasText: 'Limpar' }).click();
  await expect(campo(page, 'nome')).toHaveValue('');
});
