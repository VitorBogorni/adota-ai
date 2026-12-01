// Endereço da API. Pode ser trocado na tela "Servidor" e fica salvo no aparelho.

import { Capacitor } from '@capacitor/core';

import { lerTexto, remover, salvarTexto } from '../adapters/armazenamento';

const CHAVE = 'servidor-url';
const PORTA_API = 3333;

let emMemoria: string | null = null;

function normalizar(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Padrão quando ninguém configurou nada:
 *  - VITE_API_URL, se o build definiu;
 *  - no app Android, o computador visto pelo emulador (10.0.2.2);
 *  - no navegador, o mesmo computador que serviu a página, na porta da API.
 */
export function urlPadrao(): string {
  const doBuild = import.meta.env.VITE_API_URL as string | undefined;
  if (doBuild) return normalizar(doBuild);
  if (Capacitor.getPlatform() === 'android') return `http://10.0.2.2:${PORTA_API}`;
  const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  return `http://${host}:${PORTA_API}`;
}

export async function obterUrlServidor(): Promise<string> {
  if (emMemoria) return emMemoria;
  emMemoria = normalizar((await lerTexto(CHAVE)) ?? urlPadrao());
  return emMemoria;
}

export async function salvarUrlServidor(url: string): Promise<string> {
  emMemoria = normalizar(url);
  await salvarTexto(CHAVE, emMemoria);
  return emMemoria;
}

export async function restaurarUrlPadrao(): Promise<string> {
  await remover(CHAVE);
  emMemoria = urlPadrao();
  return emMemoria;
}
