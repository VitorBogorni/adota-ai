import { defineCustomElements } from '@ionic/pwa-elements/loader';
import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { registrarServiceWorker } from './pwa';

// Câmera no navegador (no celular o Capacitor usa a câmera nativa).
void defineCustomElements(window);

// Versão web: abre sem rede depois do primeiro acesso.
registrarServiceWorker();

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
