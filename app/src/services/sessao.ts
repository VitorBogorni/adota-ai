// Sessão do app: o token e a conta de quem entrou, guardados no aparelho (Preferences).
// O http.ts lê o token daqui; as telas acompanham as mudanças por assinarSessao().

import { lerJson, remover, salvarJson } from '../adapters/armazenamento';
import type { Sessao } from '../domain/conta';

const CHAVE = 'sessao';

export type MotivoMudanca = 'entrou' | 'saiu' | 'expirou';
type Ouvinte = (sessao: Sessao | null, motivo: MotivoMudanca) => void;

let atual: Sessao | null = null;
const ouvintes = new Set<Ouvinte>();

function sessaoValida(s: unknown): s is Sessao {
  if (!s || typeof s !== 'object') return false;
  const { token, usuario } = s as Partial<Sessao>;
  return typeof token === 'string' && token !== '' && !!usuario && typeof usuario.id === 'number';
}

/** Lê a sessão guardada (na abertura do app). Leitura assíncrona: o app mostra a abertura enquanto isso. */
export async function carregarSessao(): Promise<Sessao | null> {
  const guardada = await lerJson<unknown>(CHAVE);
  atual = sessaoValida(guardada) ? guardada : null;
  return atual;
}

export function sessaoAtual(): Sessao | null {
  return atual;
}

export function tokenAtual(): string | null {
  return atual?.token ?? null;
}

function avisarOuvintes(motivo: MotivoMudanca): void {
  for (const ouvinte of ouvintes) ouvinte(atual, motivo);
}

export async function guardarSessao(sessao: Sessao): Promise<void> {
  atual = sessao;
  await salvarJson(CHAVE, sessao);
  avisarOuvintes('entrou');
}

export async function apagarSessao(motivo: 'saiu' | 'expirou'): Promise<void> {
  if (atual === null && motivo === 'expirou') return; // dois 401 seguidos: avisa uma vez só
  atual = null;
  await remover(CHAVE);
  avisarOuvintes(motivo);
}

/** Avisa a cada entrada ou saída. Devolve a função que para de avisar. */
export function assinarSessao(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}
