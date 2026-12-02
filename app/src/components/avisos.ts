// Avisos rápidos (toast) do app: um lugar só para o visual de sucesso, erro e informação.
// Usa o controlador global do Ionic, e não o hook useIonToast, porque o hook fecha o
// aviso quando a tela que o abriu sai da pilha (ex.: "Pet excluído" e volta para a lista).

import { toastController } from '@ionic/core/components';
import { defineCustomElement } from '@ionic/core/components/ion-toast.js';
import { alertCircleOutline, checkmarkCircleOutline, informationCircleOutline } from 'ionicons/icons';

defineCustomElement();

export type TipoAviso = 'sucesso' | 'erro' | 'info';

export interface Aviso {
  mensagem: string;
  tipo: TipoAviso;
  /** Botão no aviso, ex.: "Tentar novamente" ou "Descartar". */
  acao?: { texto: string; aoClicar: () => void };
  duracaoMs?: number;
}

const VISUAL: Record<TipoAviso, { cor: string; icone: string; duracao: number }> = {
  sucesso: { cor: 'success', icone: checkmarkCircleOutline, duracao: 2500 },
  erro: { cor: 'danger', icone: alertCircleOutline, duracao: 6000 },
  info: { cor: 'dark', icone: informationCircleOutline, duracao: 5000 },
};

export async function avisar({ mensagem, tipo, acao, duracaoMs }: Aviso): Promise<void> {
  const visual = VISUAL[tipo];
  // Um aviso por vez: o novo substitui o anterior.
  await toastController.dismiss().catch(() => undefined);
  const toast = await toastController.create({
    message: mensagem,
    color: visual.cor,
    icon: visual.icone,
    duration: duracaoMs ?? (acao ? Math.max(visual.duracao, 10_000) : visual.duracao),
    position: 'bottom',
    // Acima da barra de abas; nas telas de login (sem abas), no rodapé.
    positionAnchor: document.getElementById('barra-abas') ? 'barra-abas' : undefined,
    swipeGesture: 'vertical',
    buttons: acao ? [{ text: acao.texto, handler: acao.aoClicar }] : [{ text: 'OK', role: 'cancel' }],
  });
  await toast.present();
}
