// Estado de login para as telas. O SessaoProvider (components/) preenche este contexto.
//
// O App troca a área pública (Entrar, Criar conta) pela área logada (abas) conforme a
// sessão. Cada área tem o próprio roteador, que lê a URL do navegador ao montar; por isso
// iniciarSessao/encerrarSessao acertam a URL ANTES de trocar a área.

import { createContext, useContext } from 'react';

import type { Sessao, Usuario } from '../domain/conta';
import { guardarSessao } from '../services/sessao';

export interface EstadoSessao {
  /** Lendo a sessão guardada no aparelho (Preferences é assíncrono). */
  carregando: boolean;
  usuario: Usuario | null;
}

export const ContextoSessao = createContext<EstadoSessao>({ carregando: true, usuario: null });

export function useSessao(): EstadoSessao {
  return useContext(ContextoSessao);
}

/** Tela que a pessoa tentou abrir sem estar logada (ex.: link para /pets/42). */
let destinoDepoisDoLogin: string | null = null;

export function guardarDestino(rota: string): void {
  if (rota !== '/' && rota !== '/entrar' && rota !== '/criar-conta') destinoDepoisDoLogin = rota;
}

/** A pessoa chegou ao Entrar pelo "Quero adotar" de um pet do catálogo? */
export function veioParaAdotar(): boolean {
  return destinoDepoisDoLogin?.startsWith('/adotar/') ?? false;
}

/** Depois de entrar ou criar a conta: vai para a tela que ela queria (ou para os pets). */
export async function iniciarSessao(sessao: Sessao): Promise<void> {
  window.history.replaceState(null, '', destinoDepoisDoLogin ?? '/pets');
  destinoDepoisDoLogin = null;
  await guardarSessao(sessao);
}
