// Apoio aos testes ponta a ponta: endereço da API, conta de administrador dos testes
// e login sem passar pela tela (a sessão vai direto para o armazenamento do app).

import type { APIRequestContext, APIResponse, Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export const API = `http://localhost:${process.env.E2E_PORTA_API ?? '3334'}`;

/** A mesma senha que o playwright.config.ts passa para a API (ADMIN_SENHA). */
export const ADMIN = { email: 'admin@adotaai.com.br', senha: 'Admin-e2e-2026' };

export interface SessaoTeste {
  token: string;
  usuario: { id: number; nome: string; papel: string };
}

export async function loginNaApi(request: APIRequestContext, conta = ADMIN): Promise<SessaoTeste> {
  const r = await request.post(`${API}/auth/entrar`, { data: conta });
  expect(r.status(), `login de ${conta.email}`).toBe(200);
  return (await r.json()) as SessaoTeste;
}

/**
 * Abre o app já logado: grava a sessão onde o Preferences guarda no navegador
 * (localStorage, chave "CapacitorStorage.sessao") antes de o app carregar.
 */
export async function entrarSemTela(page: Page, sessao: SessaoTeste): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem('CapacitorStorage.sessao', JSON.stringify(s));
  }, sessao);
}

/** GET na API com o token (para conferir o que o servidor guardou). */
export async function getNaApi(request: APIRequestContext, caminho: string, token: string): Promise<APIResponse> {
  return request.get(`${API}${caminho}`, { headers: { Authorization: `Bearer ${token}` } });
}

// ---- Formulário de pet ----

export function campo(page: Page, id: string): Locator {
  return page.locator(`#campo-${id} input, #campo-${id} textarea`).first();
}

export async function escolher(page: Page, id: string, opcao: string): Promise<void> {
  await page.locator(`#campo-${id}`).click();
  await page.locator('ion-action-sheet button', { hasText: opcao }).click();
  await expect(page.locator('ion-action-sheet')).toHaveCount(0);
}

export async function preencherGato(page: Page, nome: string): Promise<void> {
  await campo(page, 'nome').fill(nome);
  await escolher(page, 'especie', 'Gato');
  await page.getByRole('radio', { name: 'Macho' }).click();
  await escolher(page, 'porte', 'Médio');
  await campo(page, 'idade').fill('1');
  await campo(page, 'dataResgate').fill('2026-11-20');
  await campo(page, 'telefone').fill('51988887777');
  await campo(page, 'descricao').fill('Gato tranquilo, gosta de colo.');
}
