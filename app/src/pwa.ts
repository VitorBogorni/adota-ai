// Registra o service worker (pwa/sw.js) só na versão web publicada (build de produção,
// fora do app nativo e em contexto seguro: https ou localhost). No APK os arquivos já estão
// no aparelho, e no `npm run app` (desenvolvimento) o cache atrapalharia.

import { Capacitor } from '@capacitor/core';

export function registrarServiceWorker(): void {
  if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}
