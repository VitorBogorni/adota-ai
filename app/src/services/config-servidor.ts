// Endereço da API. O app do cliente não tem tela para trocar o servidor: o endereço
// vem do build (VITE_API_URL, ex.: https://api-adota.caraxes.com.br).
// Sem VITE_API_URL (desenvolvimento):
//  - no app Android, o computador visto pelo emulador (10.0.2.2);
//  - no navegador, o mesmo computador que serviu a página, na porta da API.

import { Capacitor } from '@capacitor/core';

const PORTA_API = 3333;

export function urlDaApi(): string {
  const doBuild = import.meta.env.VITE_API_URL as string | undefined;
  if (doBuild) return doBuild.trim().replace(/\/+$/, '');
  if (Capacitor.getPlatform() === 'android') return `http://10.0.2.2:${PORTA_API}`;
  const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  return `http://${host}:${PORTA_API}`;
}

export async function obterUrlServidor(): Promise<string> {
  return urlDaApi();
}
