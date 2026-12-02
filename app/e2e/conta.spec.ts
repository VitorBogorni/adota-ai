// Contas: login, cadastro de cliente pelo botão "Criar conta", cada conta só com os
// próprios pets, administrador com a aba Contas, troca de senha e saída.

import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { ADMIN, entrarSemTela, loginNaApi, preencherGato } from './apoio';

test.describe.configure({ mode: 'serial' });

const CLIENTE = {
  nome: 'ONG Patinhas do Sul',
  email: `patinhas-${Date.now()}@exemplo.com.br`,
  telefone: '51988887777',
  senha: 'patinhas2026',
};

// :not(.cloned-input): o Ionic cria uma cópia temporária do campo quando o teclado pode cobri-lo.
const doLogin = (page: Page, id: 'email' | 'senha') => page.locator(`#campo-${id} input:not(.cloned-input)`);
const daConta = (page: Page, id: string) => page.locator(`#conta-${id} input:not(.cloned-input)`);

async function entrarPelaTela(page: Page, email: string, senha: string) {
  await doLogin(page, 'email').fill(email);
  await doLogin(page, 'senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

test('sem login, qualquer tela leva ao Entrar; erros de login aparecem em texto', async ({ page }) => {
  await page.goto('/pets');
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('button', { name: 'Criar conta grátis' })).toBeVisible();

  // Campos vazios: erro em cada um e foco no primeiro.
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Informe o e-mail.')).toBeVisible();
  await expect(page.getByText('Informe a senha.')).toBeVisible();
  await expect(doLogin(page, 'email')).toBeFocused();

  // Senha errada: o servidor responde 401 e o app avisa, sem entrar.
  await entrarPelaTela(page, ADMIN.email, 'senha-errada-1');
  await expect(page.getByTestId('status-login')).toHaveText('E-mail ou senha incorretos.');
  await expect(doLogin(page, 'senha')).toHaveValue('');
  await expect(page).toHaveURL(/\/entrar$/);

  // O botão de mostrar a senha fala português.
  await doLogin(page, 'senha').fill('abc');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(doLogin(page, 'senha')).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Esconder senha' })).toBeVisible();
});

test('cliente: cria a conta pelo botão, começa sem pets e só vê os que cadastrou', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Criar conta grátis' }).click();
  await expect(page).toHaveURL(/\/criar-conta$/);

  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page.getByTestId('status-conta')).toHaveText('Corrija os 5 campos destacados.');
  await expect(daConta(page, 'nome')).toBeFocused();

  await daConta(page, 'nome').fill(CLIENTE.nome);
  await daConta(page, 'email').fill(CLIENTE.email);
  await daConta(page, 'telefone').fill(CLIENTE.telefone);
  await expect(daConta(page, 'telefone')).toHaveValue('(51) 98888-7777');
  await daConta(page, 'senha').fill('curta1');
  await daConta(page, 'confirmacao').fill('outra');
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page.getByText('A senha precisa de pelo menos 8 caracteres.')).toBeVisible();
  await expect(page.getByText('As senhas não são iguais.')).toBeVisible();

  await daConta(page, 'senha').fill(CLIENTE.senha);
  await daConta(page, 'confirmacao').fill(CLIENTE.senha);
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();

  // Já entra logado, na lista dele, vazia.
  await expect(page.locator('ion-toast').first()).toContainText('Conta criada!');
  await expect(page).toHaveURL(/\/pets$/);
  await expect(page.locator('ion-title', { hasText: 'Meus pets' })).toBeVisible();
  await expect(page.getByText('Você ainda não cadastrou nenhum pet.')).toBeVisible();
  await expect(page.locator('ion-tab-button[tab="contas"]')).toHaveCount(0); // não é admin

  // Cadastra o primeiro pet: só ele aparece na lista (os de exemplo são do admin).
  await page.getByRole('button', { name: 'Cadastrar o primeiro pet' }).click();
  await preencherGato(page, 'Pirata');
  await page.getByRole('button', { name: 'Cadastrar pet' }).click();
  await expect(page.locator('h1', { hasText: 'Pirata' })).toBeVisible();
  await page.goto('/pets');
  await expect(page.locator('ion-item', { hasText: 'Pirata' })).toBeVisible();
  await expect(page.locator('ion-item', { hasText: 'Caramelo' })).toHaveCount(0);
  await expect(page.locator('.contagem')).toHaveText('1 pet');
});

test('cliente: troca a senha, sai, e um link para pet de outra conta não abre', async ({ page, request }) => {
  await entrarSemTela(page, await loginNaApi(request, CLIENTE));
  await page.goto('/conta');
  await expect(page.locator('h1', { hasText: CLIENTE.nome })).toBeVisible();
  await expect(page.getByText(CLIENTE.email)).toBeVisible();

  // Trocar senha: a atual errada é recusada pelo servidor.
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  const modal = page.locator('ion-modal');
  await modal.locator('#senha-senhaAtual input:not(.cloned-input)').fill('nao-e-essa-1');
  await modal.locator('#senha-novaSenha input:not(.cloned-input)').fill('novaSenha2026');
  await modal.locator('#senha-confirmacao input:not(.cloned-input)').fill('novaSenha2026');
  await modal.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(modal.getByText('Senha atual incorreta.').first()).toBeVisible();
  await modal.locator('#senha-senhaAtual input:not(.cloned-input)').fill(CLIENTE.senha);
  await modal.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.locator('ion-toast').last()).toContainText('Senha trocada');
  CLIENTE.senha = 'novaSenha2026';

  // Sair: confirmação, volta para o Entrar.
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await page.locator('ion-alert button', { hasText: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});

test('link sem login: entra e volta para a tela do link; pet de outra conta não aparece', async ({ page }) => {
  await page.goto('/pets/1'); // pet de exemplo, do administrador
  await expect(page).toHaveURL(/\/entrar$/);
  await entrarPelaTela(page, CLIENTE.email, CLIENTE.senha);
  await expect(page).toHaveURL(/\/pets\/1$/);
  await expect(page.getByText('Pet não encontrado')).toBeVisible();
});

test('administrador: vê os pets de todas as contas, quem cadastrou e a aba Contas', async ({ page, request }) => {
  await entrarSemTela(page, await loginNaApi(request, ADMIN));
  await page.goto('/pets');
  await expect(page.locator('ion-title', { hasText: 'Todos os pets' })).toBeVisible();
  await expect(page.locator('ion-item', { hasText: 'Pirata' })).toContainText(`Cadastrado por ${CLIENTE.nome}`);

  await page.locator('ion-tab-button[tab="contas"]').click();
  const linha = page.getByTestId('lista-contas').locator('ion-item', { hasText: CLIENTE.nome });
  await expect(linha).toContainText(CLIENTE.email);
  await expect(linha).toContainText('1 pet · 0 adotados');
});

test('cadastro com e-mail que já tem conta: o servidor recusa e o campo mostra o motivo', async ({ page }) => {
  await page.goto('/criar-conta');
  await daConta(page, 'nome').fill('Outra ONG');
  await daConta(page, 'email').fill(CLIENTE.email.toUpperCase());
  await daConta(page, 'telefone').fill('51977776666');
  await daConta(page, 'senha').fill('outra2026x');
  await daConta(page, 'confirmacao').fill('outra2026x');
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
  await expect(page.getByTestId('status-conta')).toContainText('Já existe uma conta com este e-mail.');
  await expect(page).toHaveURL(/\/criar-conta$/);
});
