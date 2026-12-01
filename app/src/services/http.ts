// Cliente HTTP do app. Toda chamada à API passa por aqui, que:
//  - monta a URL com o servidor configurado;
//  - corta a espera depois de TEMPO_LIMITE_MS;
//  - transforma qualquer falha em ErroApi, com uma mensagem que dá para mostrar ao usuário.

import { obterUrlServidor } from './config-servidor';

export const TEMPO_LIMITE_MS = 10_000;

export type TipoErroApi =
  | 'sem-conexao' // não chegou ao servidor (sem internet, servidor desligado, endereço errado)
  | 'tempo-esgotado' // o servidor não respondeu a tempo
  | 'validacao' // 400: o servidor recusou os dados
  | 'nao-encontrado' // 404
  | 'servidor' // 5xx
  | 'resposta-invalida'; // respondeu algo que não é a nossa API

export class ErroApi extends Error {
  constructor(
    readonly tipo: TipoErroApi,
    mensagem: string,
    readonly status?: number,
    /** Erros por campo, quando o servidor devolve 400. */
    readonly erros: Record<string, string> = {},
  ) {
    super(mensagem);
    this.name = 'ErroApi';
  }

  /** Falhas de comunicação: vale oferecer "Tentar novamente". */
  get temporario(): boolean {
    return this.tipo === 'sem-conexao' || this.tipo === 'tempo-esgotado' || this.tipo === 'servidor';
  }
}

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

function mensagemDoCorpo(corpo: unknown): string | undefined {
  if (corpo && typeof corpo === 'object' && 'mensagem' in corpo && typeof corpo.mensagem === 'string') {
    return corpo.mensagem;
  }
  return undefined;
}

function errosDoCorpo(corpo: unknown): Record<string, string> {
  if (corpo && typeof corpo === 'object' && 'erros' in corpo && corpo.erros && typeof corpo.erros === 'object') {
    return Object.fromEntries(
      Object.entries(corpo.erros as Record<string, unknown>).filter(
        (e): e is [string, string] => typeof e[1] === 'string',
      ),
    );
  }
  return {};
}

/** JSON da resposta, ou null se veio vazia ou não é JSON (ex.: página de erro do proxy). */
function lerJson(texto: string): unknown {
  if (!texto) return null;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return null;
  }
}

export interface OpcoesRequisicao {
  corpo?: unknown;
  /** Usa este servidor em vez do configurado (tela "Servidor", botão Testar). */
  servidor?: string;
}

export async function requisitar<T>(metodo: MetodoHttp, caminho: string, opcoes: OpcoesRequisicao = {}): Promise<T> {
  const base = opcoes.servidor ?? (await obterUrlServidor());
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers:
        opcoes.corpo === undefined
          ? { Accept: 'application/json' }
          : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
      signal: controle.signal,
    });
  } catch {
    clearTimeout(timer);
    if (controle.signal.aborted) {
      throw new ErroApi('tempo-esgotado', 'O servidor demorou demais para responder.');
    }
    throw new ErroApi('sem-conexao', 'Sem conexão com o servidor. Confira a internet e o endereço na aba Servidor.');
  }
  clearTimeout(timer);

  if (resposta.status === 204) return undefined as T;

  const corpo = lerJson(await resposta.text().catch(() => ''));

  if (!resposta.ok) {
    const msg = mensagemDoCorpo(corpo);
    switch (true) {
      case resposta.status === 400 || resposta.status === 413:
        throw new ErroApi('validacao', msg ?? 'O servidor recusou os dados.', resposta.status, errosDoCorpo(corpo));
      case resposta.status === 404:
        throw new ErroApi('nao-encontrado', msg ?? 'Não encontrado.', 404);
      case resposta.status >= 500:
        // 502/503/504/530: o proxy ou o túnel respondeu, mas a API está fora do ar.
        throw new ErroApi(
          'servidor',
          msg ?? `O servidor está com problema agora (erro ${resposta.status}).`,
          resposta.status,
        );
      default:
        throw new ErroApi(
          'resposta-invalida',
          msg ?? `Resposta inesperada do servidor (${resposta.status}).`,
          resposta.status,
        );
    }
  }

  if (corpo === null) {
    throw new ErroApi(
      'resposta-invalida',
      'O endereço respondeu, mas não parece ser a API do Adota Aí.',
      resposta.status,
    );
  }
  return corpo as T;
}
