// Rascunho do cadastro novo, guardado no aparelho (Preferences) enquanto a pessoa digita.

import type { FormPet } from './pet';
import { FORM_VAZIO } from './pet';

/** Chave do rascunho no aparelho (Preferences). */
export const CHAVE_RASCUNHO = 'rascunho-novo-pet';

export interface Rascunho {
  form: FormPet;
  foto: string | null;
  salvoEm: string;
  /** O mesmo cadastro mantém o mesmo id mesmo se o app for fechado. */
  idCliente?: string;
}

export function formVazio(form: FormPet, foto: string | null): boolean {
  return !foto && JSON.stringify(form) === JSON.stringify(FORM_VAZIO);
}

export type DecisaoRascunho = { acao: 'nada' } | { acao: 'restaurar' | 'oferecer'; rascunho: Rascunho };

/**
 * O que fazer quando a leitura do rascunho termina.
 *
 * Ler o Preferences é assíncrono (await). Se a pessoa começou a digitar antes de a
 * leitura terminar, colocar o rascunho no formulário apagaria o que ela acabou de digitar.
 * Nesse caso o rascunho não entra sozinho: o app oferece recuperar.
 */
export function decidirRascunho(rascunho: Rascunho | null, usuarioJaMexeu: boolean): DecisaoRascunho {
  if (rascunho === null || formVazio(rascunho.form, rascunho.foto)) return { acao: 'nada' };
  return { acao: usuarioJaMexeu ? 'oferecer' : 'restaurar', rascunho };
}
