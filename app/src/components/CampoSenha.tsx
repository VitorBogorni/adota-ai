// Campo de senha com o botão de mostrar/esconder. Feito aqui, e não com o
// IonInputPasswordToggle, porque o do Ionic anuncia "Show password" em inglês
// para o leitor de tela.

import { IonButton, IonIcon, IonInput } from '@ionic/react';
import { eyeOffOutline, eyeOutline } from 'ionicons/icons';
import type { ComponentProps } from 'react';
import { useState } from 'react';

type Props = Omit<ComponentProps<typeof IonInput>, 'type'>;

export default function CampoSenha({ disabled, ...props }: Props): React.JSX.Element {
  const [visivel, setVisivel] = useState(false);
  return (
    <IonInput {...props} disabled={disabled} type={visivel ? 'text' : 'password'}>
      <IonButton
        slot="end"
        fill="clear"
        color="medium"
        disabled={disabled}
        aria-label={visivel ? 'Esconder senha' : 'Mostrar senha'}
        aria-pressed={visivel}
        onClick={() => setVisivel((v) => !v)}
      >
        <IonIcon slot="icon-only" icon={visivel ? eyeOffOutline : eyeOutline} aria-hidden="true" />
      </IonButton>
    </IonInput>
  );
}
