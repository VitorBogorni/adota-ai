// Chamadas à API de pets. As páginas usam só estas funções; nenhuma página chama fetch.

import type { Especie, Pet, PetEntrada, StatusPet } from '../domain/pet';

import { obterUrlServidor } from './config-servidor';
import { requisitar } from './http';

export interface FiltrosPets {
  busca?: string;
  status?: StatusPet | '';
  especie?: Especie | '';
}

/** A API devolve a foto como "/fotos/x.jpg"; a tela precisa do endereço completo. */
async function comFotoCompleta(pet: Pet): Promise<Pet> {
  if (!pet.fotoUrl || /^https?:\/\//.test(pet.fotoUrl)) return pet;
  return { ...pet, fotoUrl: `${await obterUrlServidor()}${pet.fotoUrl}` };
}

/** GET /pets?busca=&status=&especie= */
export async function listarPets(filtros: FiltrosPets = {}): Promise<Pet[]> {
  const params = new URLSearchParams();
  if (filtros.busca?.trim()) params.set('busca', filtros.busca.trim());
  if (filtros.status) params.set('status', filtros.status);
  if (filtros.especie) params.set('especie', filtros.especie);
  const query = params.toString();
  const pets = await requisitar<Pet[]>('GET', `/pets${query ? `?${query}` : ''}`);
  return Promise.all(pets.map(comFotoCompleta));
}

/** GET /pets/:id */
export async function buscarPet(id: number): Promise<Pet> {
  return comFotoCompleta(await requisitar<Pet>('GET', `/pets/${id}`));
}

/** POST /pets */
export async function criarPet(dados: PetEntrada): Promise<Pet> {
  return comFotoCompleta(await requisitar<Pet>('POST', '/pets', { corpo: dados }));
}

/** PUT /pets/:id (troca o cadastro inteiro) */
export async function atualizarPet(id: number, dados: PetEntrada): Promise<Pet> {
  return comFotoCompleta(await requisitar<Pet>('PUT', `/pets/${id}`, { corpo: dados }));
}

/** PATCH /pets/:id (muda só o status) */
export async function alterarStatus(id: number, status: StatusPet): Promise<Pet> {
  return comFotoCompleta(await requisitar<Pet>('PATCH', `/pets/${id}`, { corpo: { status } }));
}

/** DELETE /pets/:id */
export async function excluirPet(id: number): Promise<void> {
  await requisitar<void>('DELETE', `/pets/${id}`);
}

export interface Saude {
  ok: boolean;
  pets: number;
}

/** GET /health (botão "Testar conexão"). Pode testar um endereço antes de salvar. */
export async function verificarServidor(servidor?: string): Promise<Saude> {
  return requisitar<Saude>('GET', '/health', { servidor });
}
