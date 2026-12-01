// Raças nas APIs públicas: dog.ceo (cães) e catfact.ninja (gatos; a TheCatAPI pede chave).
// Cada espécie é buscada uma vez e fica na memória.

import type { EspecieComRacas } from '../domain/racas';
import { racasDaCatFact, racasDaDogCeo } from '../domain/racas';

import { ErroApi, requisitar } from './http';

interface Fonte {
  nome: string;
  servidor: string;
  caminho: string;
  converter: (corpo: unknown) => string[] | null;
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export const FONTES: Record<EspecieComRacas, Fonte> = {
  cachorro: {
    nome: 'dog.ceo',
    servidor: 'https://dog.ceo',
    caminho: '/api/breeds/list/all',
    converter: (corpo) => {
      if (!ehObjeto(corpo) || corpo.status !== 'success' || !ehObjeto(corpo.message)) return null;
      const lista = Object.fromEntries(
        Object.entries(corpo.message).map(([raca, subs]) => [
          raca,
          Array.isArray(subs) ? subs.filter((s): s is string => typeof s === 'string') : [],
        ]),
      );
      return racasDaDogCeo(lista);
    },
  },
  gato: {
    nome: 'catfact.ninja',
    servidor: 'https://catfact.ninja',
    caminho: '/breeds?limit=200',
    converter: (corpo) => {
      if (!ehObjeto(corpo) || !Array.isArray(corpo.data)) return null;
      const lista = corpo.data.filter((g): g is { breed: string } => ehObjeto(g) && typeof g.breed === 'string');
      return racasDaCatFact(lista);
    },
  },
};

const cache = new Map<EspecieComRacas, Promise<string[]>>();

/** Só para os testes. */
export function limparCacheDeRacas(): void {
  cache.clear();
}

async function buscar(especie: EspecieComRacas): Promise<string[]> {
  const fonte = FONTES[especie];
  let corpo: unknown;
  try {
    corpo = await requisitar<unknown>('GET', fonte.caminho, { servidor: fonte.servidor });
  } catch (e) {
    // A mensagem original fala da "aba Servidor", que aqui não se aplica.
    const tipo = e instanceof ErroApi ? e.tipo : 'sem-conexao';
    throw new ErroApi(tipo, `Não foi possível acessar a ${fonte.nome}.`, e instanceof ErroApi ? e.status : undefined);
  }
  const racas = fonte.converter(corpo);
  if (!racas) throw new ErroApi('resposta-invalida', `A ${fonte.nome} respondeu num formato inesperado.`);
  return racas;
}

/** Lista de raças (SRD e populares primeiro). Rejeita com ErroApi; a falha não fica guardada. */
export function listarRacas(especie: EspecieComRacas): Promise<string[]> {
  let pedido = cache.get(especie);
  if (!pedido) {
    pedido = buscar(especie);
    cache.set(especie, pedido);
    pedido.catch(() => cache.delete(especie));
  }
  return pedido;
}
