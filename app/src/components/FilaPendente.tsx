// Cartão "Aguardando envio" no topo da lista.

import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSpinner,
  useIonAlert,
} from '@ionic/react';
import { alertCircleOutline, cloudUploadOutline, timeOutline, trashOutline } from 'ionicons/icons';
import { useState } from 'react';

import type { ItemFila } from '../domain/fila';
import { INTERVALO_FILA_MS, sincronizarComAviso } from '../hooks/use-sincronizacao';
import { removerDaFila } from '../services/fila-envio';

import { avisar } from './avisos';

function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function situacao(item: ItemFila): string {
  if (item.recusado) {
    const campos = Object.values(item.errosCampos ?? {}).join(' ');
    return `Recusado pelo servidor: ${item.ultimoErro ?? ''} ${campos}`.trim();
  }
  if (!item.tentativas) return `Na fila desde ${hora(item.criadoEm)}.`;
  const vezes = item.tentativas === 1 ? '1 tentativa' : `${item.tentativas} tentativas`;
  return `${vezes}, a última às ${hora(item.ultimaTentativaEm ?? item.criadoEm)}: ${item.ultimoErro ?? ''}`;
}

export default function FilaPendente({ itens }: { itens: ItemFila[] }): React.JSX.Element | null {
  const [mostrarAlerta] = useIonAlert();
  const [enviando, setEnviando] = useState(false);

  if (!itens.length) return null;
  const pendentes = itens.filter((i) => !i.recusado).length;

  async function enviarAgora() {
    setEnviando(true);
    try {
      const r = await sincronizarComAviso();
      if (r.erro) void avisar({ tipo: 'erro', mensagem: `Ainda não foi possível enviar. ${r.erro.message}` });
    } finally {
      setEnviando(false);
    }
  }

  function descartar(item: ItemFila) {
    void mostrarAlerta({
      header: `Descartar ${item.dados.nome}?`,
      message: 'Este cadastro ainda não chegou ao servidor e será apagado deste aparelho.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Descartar', role: 'destructive', handler: () => void removerDaFila(item.idCliente) },
      ],
    });
  }

  return (
    <IonCard className="fila-envio" data-testid="fila-envio">
      <IonCardHeader>
        <IonCardTitle>Aguardando envio ({itens.length})</IonCardTitle>
        <IonCardSubtitle>
          Guardados neste aparelho. O app tenta enviar sozinho a cada {Math.round(INTERVALO_FILA_MS / 1000)} s e quando
          a conexão volta.
        </IonCardSubtitle>
      </IonCardHeader>
      <IonCardContent>
        <IonList lines="full">
          {itens.map((item) => (
            <IonItem key={item.idCliente}>
              <IonIcon
                slot="start"
                aria-hidden="true"
                icon={item.recusado ? alertCircleOutline : timeOutline}
                color={item.recusado ? 'danger' : 'warning'}
              />
              <IonLabel className="ion-text-wrap">
                <h3>{item.dados.nome}</h3>
                <p>{situacao(item)}</p>
              </IonLabel>
              <IonButton
                slot="end"
                fill="clear"
                color="medium"
                onClick={() => descartar(item)}
                aria-label={`Descartar ${item.dados.nome}`}
              >
                <IonIcon icon={trashOutline} slot="icon-only" aria-hidden="true" />
              </IonButton>
            </IonItem>
          ))}
        </IonList>
        {pendentes > 0 && (
          <IonButton expand="block" onClick={() => void enviarAgora()} disabled={enviando}>
            {enviando ? (
              <IonSpinner name="crescent" slot="start" />
            ) : (
              <IonIcon icon={cloudUploadOutline} slot="start" aria-hidden="true" />
            )}
            {enviando ? 'Enviando…' : 'Enviar agora'}
          </IonButton>
        )}
      </IonCardContent>
    </IonCard>
  );
}
