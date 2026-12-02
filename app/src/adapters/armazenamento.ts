// Adaptador do armazenamento local (Capacitor Preferences).
// No celular grava nas preferências nativas; no navegador, no localStorage.
// O resto do app não importa o plugin direto: se trocar o armazenamento, muda só aqui.

import { Preferences } from '@capacitor/preferences';

/**
 * @returns o texto guardado, ou null se a chave não existe.
 * Atenção: "" (texto vazio) é um valor guardado, diferente de null. Por isso quem lê
 * compara com null (value !== null, value ?? padrão) e não usa if (value), que trataria
 * o texto vazio como "não tem nada".
 */
export async function lerTexto(chave: string): Promise<string | null> {
  const { value } = await Preferences.get({ key: chave });
  return value;
}

export async function salvarTexto(chave: string, valor: string): Promise<void> {
  await Preferences.set({ key: chave, value: valor });
}

export async function lerJson<T>(chave: string): Promise<T | null> {
  const texto = await lerTexto(chave);
  if (texto === null) return null;
  try {
    // JSON.parse('') lança erro: texto vazio ou corrompido cai no catch e vira null.
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
}

export async function salvarJson(chave: string, valor: unknown): Promise<void> {
  await salvarTexto(chave, JSON.stringify(valor));
}

export async function remover(chave: string): Promise<void> {
  await Preferences.remove({ key: chave });
}
