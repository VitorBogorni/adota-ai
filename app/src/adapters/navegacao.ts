// "Voltar" que sempre sai da tela. O goBack() do Ionic só volta quando a tela tem
// quem a abriu (routeInfo.pushedByRoute). Depois de trocar de aba ou de um `replace`
// (ex.: salvar um cadastro novo, que troca o formulário pelo detalhe), canGoBack()
// responde true, mas o goBack() não faz nada e o app fica parado na mesma tela.

import type { UseIonRouterResult } from '@ionic/react';

/** Só o que a função usa do useIonRouter() (assim o teste não precisa montar um RouteInfo inteiro). */
type Roteador = Pick<UseIonRouterResult, 'canGoBack' | 'goBack' | 'push'> & {
  routeInfo: Pick<UseIonRouterResult['routeInfo'], 'pushedByRoute'>;
};

/** Volta para a tela que abriu esta; se não houver uma, vai para `rota` como nova raiz. */
export function voltarOuIr(router: Roteador, rota: string): void {
  if (router.canGoBack() && router.routeInfo.pushedByRoute) router.goBack();
  else router.push(rota, 'root', 'replace');
}
