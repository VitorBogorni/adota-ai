// Modelo do pet. Sem React, sem Ionic, sem fetch: só tipos e conversões.

export type Especie = 'cachorro' | 'gato' | 'outro';
export type Sexo = 'macho' | 'femea';
export type Porte = 'pequeno' | 'medio' | 'grande';
export type StatusPet = 'disponivel' | 'adotado';

/** Pet como a API devolve. */
export interface Pet {
  id: number;
  nome: string;
  especie: Especie;
  sexo: Sexo;
  porte: Porte;
  idadeAnos: number;
  raca: string;
  /** AAAA-MM-DD */
  dataResgate: string;
  /** Só dígitos, com DDD. */
  telefone: string;
  descricao: string;
  vacinado: boolean;
  castrado: boolean;
  status: StatusPet;
  /** Conta que cadastrou o pet (o administrador vê de todas). */
  donoId: number;
  donoNome: string | null;
  /** URL completa da foto (o serviço já junta com o endereço do servidor). */
  fotoUrl: string | null;
  criadoEm: string;
  atualizadoEm: string;
  adotadoEm: string | null;
}

/** Corpo enviado no POST e no PUT. */
export interface PetEntrada {
  nome: string;
  especie: Especie;
  sexo: Sexo;
  porte: Porte;
  idadeAnos: number;
  raca: string;
  dataResgate: string;
  telefone: string;
  descricao: string;
  vacinado: boolean;
  castrado: boolean;
  /** Foto nova, em data URL (JPEG). */
  foto?: string;
  /** No PUT: true apaga a foto atual. */
  removerFoto?: boolean;
  /** No POST: identifica o cadastro; reenviar com o mesmo id não duplica. */
  idCliente?: string;
}

/** O que os campos do formulário guardam (texto, como o usuário digitou). */
export interface FormPet {
  nome: string;
  especie: Especie | '';
  sexo: Sexo | '';
  porte: Porte | '';
  idade: string;
  raca: string;
  dataResgate: string;
  telefone: string;
  descricao: string;
  vacinado: boolean;
  castrado: boolean;
}

export const FORM_VAZIO: FormPet = {
  nome: '',
  especie: '',
  sexo: '',
  porte: '',
  idade: '',
  raca: '',
  dataResgate: '',
  telefone: '',
  descricao: '',
  vacinado: false,
  castrado: false,
};

export const ESPECIES: Record<Especie, string> = { cachorro: 'Cachorro', gato: 'Gato', outro: 'Outro' };
export const SEXOS: Record<Sexo, string> = { macho: 'Macho', femea: 'Fêmea' };
export const PORTES: Record<Porte, string> = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande' };
export const STATUS: Record<StatusPet, string> = { disponivel: 'Disponível', adotado: 'Adotado' };
