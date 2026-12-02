// Registra o service worker (pwa/sw.js) só na versão web publicada (build de produção,
// fora do app nativo e em contexto seguro: https ou localhost). No APK os arquivos já estão
// no aparelho, e no `npm run app` (desenvolvimento) o cache atrapalharia.
//
// Atualização: quando sai uma versão nova, ela fica esperando e o app avisa
// "Nova versão disponível". A troca só acontece quando a pessoa toca em Atualizar
// (o rascunho do formulário já está salvo no aparelho, então recarregar não perde nada).

import { Capacitor } from '@capacitor/core';

import { avisar } from './components/avisos';

function oferecerAtualizacao(nova: ServiceWorker, aoAceitar: () => void): void {
  void avisar({
    mensagem: 'Nova versão do Adota Aí disponível.',
    tipo: 'info',
    duracaoMs: 0, // fica na tela até a pessoa decidir
    acao: {
      texto: 'Atualizar',
      aoClicar: () => {
        aoAceitar();
        nova.postMessage('atualizar');
      },
    },
  });
}

export function registrarServiceWorker(): void {
  if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return;

  // Só recarrega se a pessoa pediu. No primeiro acesso o service worker também assume a
  // página (controllerchange), e aí não há motivo para recarregar.
  let pediuAtualizacao = false;
  const aceitar = () => {
    pediuAtualizacao = true;
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (pediuAtualizacao) window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(
      (registro) => {
        // "installed" com uma versão já no controle = atualização (não é o primeiro acesso).
        const acompanhar = (nova: ServiceWorker | null) => {
          if (!nova) return;
          const verificar = () => {
            if (nova.state === 'installed' && navigator.serviceWorker.controller) oferecerAtualizacao(nova, aceitar);
          };
          if (nova.state === 'installed') verificar();
          else nova.addEventListener('statechange', verificar);
        };
        // Versão nova que já estava esperando (visita anterior) ou que começou a instalar
        // antes deste código rodar; e as que aparecerem depois.
        acompanhar(registro.waiting);
        acompanhar(registro.installing);
        registro.addEventListener('updatefound', () => acompanhar(registro.installing));
      },
      () => undefined,
    );
  });
}
