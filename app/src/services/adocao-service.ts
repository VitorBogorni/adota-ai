// Catálogo de adoção e pedidos. O catálogo é aberto (funciona sem login);
// pedir para adotar exige login, e o http.ts já manda o token de quem está logado.

import type { Especie, Interessado, PedidoAdocao, PetAdocao } from '../domain/pet';

import { requisitar } from './http';
import { comFotoCompleta } from './pets-service';

export interface FiltrosAdocao {
  busca?: string;
  especie?: Especie | '';
}

/** GET /adocao?busca=&especie= (só os disponíveis, de todas as contas) */
export async function listarParaAdocao(filtros: FiltrosAdocao = {}): Promise<PetAdocao[]> {
  const params = new URLSearchParams();
  if (filtros.busca?.trim()) params.set('busca', filtros.busca.trim());
  if (filtros.especie) params.set('especie', filtros.especie);
  const query = params.toString();
  const pets = await requisitar<PetAdocao[]>('GET', `/adocao${query ? `?${query}` : ''}`);
  return Promise.all(pets.map(comFotoCompleta));
}

/** GET /adocao/:id (com login, vem também "meu" e o pedido desta conta) */
export async function buscarParaAdocao(id: number): Promise<PetAdocao> {
  return comFotoCompleta(await requisitar<PetAdocao>('GET', `/adocao/${id}`));
}

/** POST /adocao/:id/interesse ("Quero adotar"); devolve o pedido com o contato. */
export async function quererAdotar(id: number): Promise<PedidoAdocao> {
  return requisitar<PedidoAdocao>('POST', `/adocao/${id}/interesse`);
}

/** GET /pets/:id/interesses (só o dono do pet e o administrador) */
export async function listarInteressados(id: number): Promise<Interessado[]> {
  return requisitar<Interessado[]>('GET', `/pets/${id}/interesses`);
}
