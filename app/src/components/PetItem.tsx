import { IonBadge, IonItem, IonLabel } from '@ionic/react';

import { idadeTexto } from '../domain/formatacao';
import type { Pet } from '../domain/pet';
import { ESPECIES, SEXOS, STATUS } from '../domain/pet';

import FotoPet from './FotoPet';

interface Props {
  pet: Pet;
  onAbrir: (pet: Pet) => void;
  /** Administrador: mostra a conta que cadastrou o pet. */
  mostrarDono?: boolean;
}

/** Uma linha da lista de pets. Tocar abre o detalhe. */
export default function PetItem({ pet, onAbrir, mostrarDono = false }: Props): React.JSX.Element {
  return (
    <IonItem button detail onClick={() => onAbrir(pet)} data-testid={`pet-${pet.id}`}>
      <div slot="start">
        <FotoPet nome={pet.nome} src={pet.fotoUrl} tamanho="miniatura" />
      </div>
      <IonLabel>
        <h2>
          <strong>{pet.nome}</strong>
        </h2>
        <p>
          {ESPECIES[pet.especie]} · {SEXOS[pet.sexo]} · {idadeTexto(pet.idadeAnos)}
        </p>
        <p>{pet.raca || 'Raça não informada'}</p>
        {mostrarDono && pet.donoNome !== null && <p className="dono-pet">Cadastrado por {pet.donoNome}</p>}
      </IonLabel>
      <IonBadge slot="end" color={pet.status === 'disponivel' ? 'success' : 'medium'}>
        {STATUS[pet.status]}
      </IonBadge>
    </IonItem>
  );
}
