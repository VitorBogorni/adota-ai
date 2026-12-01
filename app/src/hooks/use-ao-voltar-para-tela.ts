import { useIonViewDidLeave, useIonViewWillEnter } from '@ionic/react';
import { useEffect, useRef } from 'react';

/**
 * O Ionic mantém as telas montadas na pilha de navegação. Este hook roda `acao`
 * quando o usuário volta para a tela (ex.: depois de editar um pet, a lista recarrega).
 */
export function useAoVoltarParaTela(acao: () => void): void {
  const saiu = useRef(false);
  const acaoAtual = useRef(acao);

  useEffect(() => {
    acaoAtual.current = acao;
  });

  useIonViewDidLeave(() => {
    saiu.current = true;
  });

  useIonViewWillEnter(() => {
    if (!saiu.current) return;
    saiu.current = false;
    acaoAtual.current();
  });
}
