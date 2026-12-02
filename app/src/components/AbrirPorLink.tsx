// Deep links: um link de fora do app (ex.: uma notificação com "adotaai://pets/42")
// abre a tela certa. A tela de detalhe busca o pet 42 na API pelo ID; nada depende
// do que estava na memória.
//
// Testar no Android (emulador ou celular no cabo):
//   adb shell am start -a android.intent.action.VIEW -d "adotaai://pets/3"

import { App as AppNativo } from '@capacitor/app';
import { useIonRouter } from '@ionic/react';
import { useEffect, useRef } from 'react';

import { rotaDoLink } from '../domain/rotas';

export default function AbrirPorLink(): null {
  const router = useIonRouter();
  const routerAtual = useRef(router);
  useEffect(() => {
    routerAtual.current = router;
  });

  useEffect(() => {
    function abrir(link: string) {
      const rota = rotaDoLink(link);
      if (rota) routerAtual.current.push(rota, 'forward', 'push');
    }

    // App aberto ou em segundo plano recebendo o link.
    const ouvinte = AppNativo.addListener('appUrlOpen', (evento) => abrir(evento.url));
    // App que estava fechado e foi aberto pelo link.
    AppNativo.getLaunchUrl().then(
      (inicio) => {
        if (inicio?.url) abrir(inicio.url);
      },
      () => undefined,
    );

    return () => {
      void ouvinte.then((o) => o.remove());
    };
  }, []);

  return null;
}
