import { IonIcon } from '@ionic/react';
import { paw } from 'ionicons/icons';
import { useState } from 'react';

import type { Pet } from '../domain/pet';

interface Props {
  nome: string;
  /** URL completa ou data URL. Sem foto (ou se a imagem não carregar) mostra a patinha. */
  src: Pet['fotoUrl'] | undefined;
  tamanho: 'miniatura' | 'grande';
}

export default function FotoPet({ nome, src, tamanho }: Props): React.JSX.Element {
  // Guarda qual endereço falhou: se a foto mudar, tenta carregar a nova.
  const [srcQueFalhou, setSrcQueFalhou] = useState<string | null>(null);

  return (
    <div className={`foto-pet foto-pet--${tamanho}`}>
      {src && src !== srcQueFalhou ? (
        <img src={src} alt={`Foto de ${nome}`} loading="lazy" onError={() => setSrcQueFalhou(src)} />
      ) : (
        <IonIcon icon={paw} aria-label={`${nome} ainda não tem foto`} role="img" />
      )}
    </div>
  );
}
