import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { cloudOfflineOutline, refreshOutline } from 'ionicons/icons';

interface Props {
  titulo: string;
  mensagem: string;
  onTentarDeNovo?: () => void;
  tentando?: boolean;
}

/** Tela de erro com "Tentar novamente": usada quando não há nada para mostrar. */
export default function EstadoErro({ titulo, mensagem, onTentarDeNovo, tentando = false }: Props): React.JSX.Element {
  return (
    <div className="estado" role="alert">
      <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
      <h2>{titulo}</h2>
      <p>{mensagem}</p>
      {onTentarDeNovo && (
        <IonButton onClick={onTentarDeNovo} disabled={tentando}>
          {tentando ? <IonSpinner name="crescent" slot="start" /> : <IonIcon icon={refreshOutline} slot="start" />}
          {tentando ? 'Tentando…' : 'Tentar novamente'}
        </IonButton>
      )}
    </div>
  );
}
