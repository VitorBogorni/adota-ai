import { IonBadge, IonItem, IonLabel } from '@ionic/react';

import { idadeTexto } from '../domain/formatacao';
import type { Pet } from '../domain/pet';
import { ESPECIES, SEXOS, STATUS } from '../domain/pet';

import FotoPet from './FotoPet';

/** O que a linha precisa: serve para o pet do dono (Pet) e para o do catálogo (PetAdocao). */
type PetResumo = Pick<Pet, 'id' | 'nome' | 'especie' | 'sexo' | 'idadeAnos' | 'raca' | 'fotoUrl' | 'donoNome'> &
  Partial<Pick<Pet, 'status' | 'interessados'>>;

interface Props {
  pet: PetResumo;
  onAbrir: () => void;
  /** Administrador e catálogo: mostra quem cadastrou o pet. */
  mostrarDono?: boolean;
  /** Prefixo do data-testid: a lista do dono e o catálogo ficam os dois no DOM. */
  prefixoTeste?: string;
}

/** Uma linha da lista de pets. Tocar abre o detalhe. */
export default function PetItem({ pet, onAbrir, mostrarDono = false, prefixoTeste = 'pet' }: Props): React.JSX.Element {
  const pedidos = pet.interessados ?? 0;
  return (
    <IonItem button detail onClick={onAbrir} data-testid={`${prefixoTeste}-${pet.id}`}>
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
        {pedidos > 0 && (
          <p className="pedidos-pet">{pedidos === 1 ? '1 pedido de adoção' : `${pedidos} pedidos de adoção`}</p>
        )}
      </IonLabel>
      {pet.status && (
        <IonBadge slot="end" color={pet.status === 'disponivel' ? 'success' : 'medium'}>
          {STATUS[pet.status]}
        </IonBadge>
      )}
    </IonItem>
  );
}
