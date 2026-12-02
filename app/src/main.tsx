import { App as AppNativo } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { defineCustomElements } from '@ionic/pwa-elements/loader';
import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { rotaDoLink } from './domain/rotas';
import { registrarServiceWorker } from './pwa';

// Câmera no navegador (no celular o Capacitor usa a câmera nativa).
void defineCustomElements(window);

// Versão web: abre sem rede depois do primeiro acesso.
registrarServiceWorker();

/**
 * App fechado e aberto por um link (ex.: notificação com adotaai://pets/42): a URL já
 * começa na tela do link, antes de o roteador montar, igual a abrir /pets/42 no navegador.
 * Navegar depois da montagem disputaria com o redirecionamento inicial de / para /pets.
 * Com o app já aberto, quem trata o link é o AbrirPorLink.
 */
async function comecarNaTelaDoLink(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const inicio = await AppNativo.getLaunchUrl();
    const rota = inicio?.url ? rotaDoLink(inicio.url) : null;
    if (rota) window.history.replaceState(null, '', rota);
  } catch {
    // Sem o link, o app abre na lista, como sempre.
  }
}

void comecarNaTelaDoLink().then(() => {
  const container = document.getElementById('root');
  const root = createRoot(container!);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});
