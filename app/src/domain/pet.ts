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
  /** Quantas pessoas pediram para adotar (a API manda para o dono e o administrador). */
  interessados?: number;
}

/** Contato de quem cuida do pet: só aparece para quem pediu para adotar. */
export interface ContatoAdocao {
  nome: string;
  /** Só dígitos, com DDD. */
  telefone: string;
}

/** Pedido de adoção ("Quero adotar") feito pela conta logada. */
export interface PedidoAdocao {
  criadoEm: string;
  contato: ContatoAdocao;
}

/** Pet como o catálogo aberto mostra: sem telefone e sem a conta dona. */
export interface PetAdocao {
  id: number;
  nome: string;
  especie: Especie;
  sexo: Sexo;
  porte: Porte;
  idadeAnos: number;
  raca: string;
  dataResgate: string;
  descricao: string;
  vacinado: boolean;
  castrado: boolean;
  fotoUrl: string | null;
  criadoEm: string;
  /** Quem cuida do pet (ONG ou protetor). */
  donoNome: string | null;
  /** Só no detalhe: o pet é da conta logada? */
  meu?: boolean;
  /** Só no detalhe, com login: o pedido desta conta, se já fez. */
  pedido?: PedidoAdocao | null;
}

/** Quem pediu para adotar um pet (o dono vê). */
export interface Interessado {
  nome: string;
  email: string;
  telefone: string;
  criadoEm: string;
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
