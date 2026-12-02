// Chamadas à API de contas. Estas funções só falam com o servidor: guardar a sessão no
// aparelho é com quem chama (ver hooks/use-sessao.ts), para a tela decidir para onde ir antes.

import { remover } from '../adapters/armazenamento';
import type { ContaResumo, Sessao } from '../domain/conta';
import { CHAVE_RASCUNHO } from '../domain/rascunho';

import { limparFila } from './fila-envio';
import { requisitar } from './http';
import { apagarSessao } from './sessao';

/** POST /auth/entrar */
export async function entrar(email: string, senha: string): Promise<Sessao> {
  return requisitar<Sessao>('POST', '/auth/entrar', { corpo: { email: email.trim().toLowerCase(), senha } });
}

/** POST /auth/cadastro: o cliente cria a conta e já fica logado. */
export async function criarConta(dados: {
  nome: string;
  email: string;
  telefone: string;
  senha: string;
}): Promise<Sessao> {
  return requisitar<Sessao>('POST', '/auth/cadastro', { corpo: dados });
}

/** PUT /auth/senha */
export async function trocarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
  await requisitar<void>('PUT', '/auth/senha', { corpo: { senhaAtual, novaSenha } });
}

/** GET /contas (só administrador) */
export async function listarContas(): Promise<ContaResumo[]> {
  return requisitar<ContaResumo[]>('GET', '/contas');
}

/**
 * Sai da conta: avisa o servidor (se der) e apaga deste aparelho a sessão, a fila de
 * envio e o rascunho, que eram dessa conta. Sem internet, sai do mesmo jeito.
 */
export async function sair(): Promise<void> {
  try {
    await requisitar<void>('POST', '/auth/sair');
  } catch {
    // Sem conexão: o token vence sozinho no servidor; aqui ele some agora.
  }
  await limparFila();
  await remover(CHAVE_RASCUNHO);
  await apagarSessao('saiu');
}
