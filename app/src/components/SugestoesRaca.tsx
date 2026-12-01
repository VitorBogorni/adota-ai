// Sugestões embaixo do campo Raça, vindas das APIs públicas.
// Se a API pública falhar, avisa e o campo continua aceitando qualquer texto.

import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { cloudOfflineOutline, refreshOutline } from 'ionicons/icons';

import { sugerirRacas } from '../domain/racas';
import { useRacas } from '../hooks/use-racas';

interface Props {
  especie: string;
  texto: string;
  desabilitado: boolean;
  onEscolher: (raca: string) => void;
}

export default function SugestoesRaca({ especie, texto, desabilitado, onEscolher }: Props): React.JSX.Element | null {
  const { estado, racas, fonte, erro, tentarDeNovo } = useRacas(especie);

  if (estado === 'inativo') return null;

  if (estado === 'carregando') {
    return (
      <p className="sugestoes-raca sugestoes-raca--status" aria-live="polite">
        <IonSpinner name="dots" aria-hidden="true" /> Buscando raças na {fonte}…
      </p>
    );
  }

  if (estado === 'erro') {
    return (
      <div className="sugestoes-raca sugestoes-raca--status" role="status" data-testid="sugestoes-raca-erro">
        <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
        <span>
          Sem sugestões. {erro?.message} Digite a raça normalmente.{' '}
          <IonButton fill="clear" size="small" onClick={tentarDeNovo} disabled={desabilitado}>
            <IonIcon icon={refreshOutline} slot="start" aria-hidden="true" />
            Tentar de novo
          </IonButton>
        </span>
      </div>
    );
  }

  const sugestoes = sugerirRacas(racas, texto);
  if (!sugestoes.length) return null;

  return (
    <div className="sugestoes-raca" role="group" aria-label={`Sugestões de raça da ${fonte}`}>
      <span className="sugestoes-raca__rotulo">Sugestões da {fonte}:</span>
      {sugestoes.map((raca) => (
        <IonButton
          key={raca}
          size="small"
          fill="outline"
          shape="round"
          color="secondary"
          disabled={desabilitado}
          onClick={() => onEscolher(raca)}
        >
          {raca}
        </IonButton>
      ))}
    </div>
  );
}
