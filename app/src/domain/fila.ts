// Fila de cadastros feitos sem conexão. Só entra cadastro novo (POST); o envio fica em
// services/fila-envio.ts.

import type { PetEntrada } from './pet';

export type EntradaComId = PetEntrada & { idCliente: string };

export interface ItemFila {
  idCliente: string;
  dados: EntradaComId;
  /** ISO: quando entrou na fila. */
  criadoEm: string;
  tentativas: number;
  ultimaTentativaEm: string | null;
  ultimoErro: string | null;
  /** O servidor recusou os dados (400): não é reenviado sozinho. */
  recusado: boolean;
  errosCampos?: Record<string, string>;
}

/** UUID v4. Usa crypto.randomUUID quando existe; senão (página por http no IP da rede), getRandomValues. */
export function gerarIdCliente(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
