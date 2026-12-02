// Deep links com o app já aberto: um link de fora (ex.: uma notificação com
// "adotaai://pets/42") leva para a tela certa. A tela de detalhe busca o pet 42 na API
// pelo ID; nada depende do que estava na memória.
// Com o app fechado, o main.tsx já começa na tela do link.
//
// Testar no Android (emulador ou celular no cabo):
//   adb shell am start -a android.intent.action.VIEW -d "adotaai://pets/3"

import { App as AppNativo } from '@capacitor/app';
import { useIonRouter } from '@ionic/react';
import { useEffect, useRef } from 'react';

import { rotaParaAbrir } from '../domain/rotas';

export default function AbrirPorLink(): null {
  const router = useIonRouter();
  const routerAtual = useRef(router);
  useEffect(() => {
    routerAtual.current = router;
  });

  useEffect(() => {
    // Na partida a frio o Android entrega o mesmo link de novo por este evento; como o
    // app já está na tela dele, rotaParaAbrir devolve null e nada acontece.
    const ouvinte = AppNativo.addListener('appUrlOpen', (evento) => {
      const rota = rotaParaAbrir(evento.url, window.location.pathname);
      if (rota) routerAtual.current.push(rota, 'forward', 'push');
    });
    return () => {
      void ouvinte.then((o) => o.remove());
    };
  }, []);

  return null;
}
