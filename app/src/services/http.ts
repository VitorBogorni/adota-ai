// Cliente HTTP do app. Toda chamada à API passa por aqui, que:
//  - monta a URL com o endereço da API e manda o token de quem entrou;
//  - corta a espera depois de TEMPO_LIMITE_MS;
//  - transforma qualquer falha em ErroApi, com uma mensagem que dá para mostrar ao usuário.
// Lembrete: o fetch NÃO lança erro em 400/401/500. Quem decide é o response.ok, aqui.

import { obterUrlServidor } from './config-servidor';
import { apagarSessao, tokenAtual } from './sessao';

export const TEMPO_LIMITE_MS = 10_000;

export type TipoErroApi =
  | 'sem-conexao' // não chegou ao servidor (sem internet, servidor desligado, endereço errado)
  | 'tempo-esgotado' // o servidor não respondeu a tempo
  | 'validacao' // 400/409/429: o servidor recusou os dados (ou as tentativas)
  | 'sem-sessao' // 401: login vencido ou senha errada
  | 'proibido' // 403: a conta não tem permissão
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
  /** Outro servidor (APIs públicas de raças). Para ele não vai o token de login. */
  servidor?: string;
}

/** Rotas em que o 401 quer dizer "senha errada", e não "sessão vencida". */
const ROTAS_DE_LOGIN = ['/auth/entrar', '/auth/cadastro'];

export async function requisitar<T>(metodo: MetodoHttp, caminho: string, opcoes: OpcoesRequisicao = {}): Promise<T> {
  const base = opcoes.servidor ?? (await obterUrlServidor());
  // O token só vai para a nossa API, nunca para a API pública de terceiros.
  const token = opcoes.servidor === undefined ? tokenAtual() : null;
  const cabecalhos: Record<string, string> = { Accept: 'application/json' };
  if (opcoes.corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  if (token) cabecalhos.Authorization = `Bearer ${token}`;
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  let resposta: Response;
  try {
    resposta = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
      signal: controle.signal,
    });
  } catch {
    clearTimeout(timer);
    if (controle.signal.aborted) {
      throw new ErroApi('tempo-esgotado', 'O servidor demorou demais para responder.');
    }
    throw new ErroApi('sem-conexao', 'Sem conexão com o servidor. Confira a internet e tente de novo.');
  }
  clearTimeout(timer);

  if (resposta.status === 204) return undefined as T;

  const corpo = lerJson(await resposta.text().catch(() => ''));

  if (!resposta.ok) {
    const msg = mensagemDoCorpo(corpo);
    switch (true) {
      case resposta.status === 401:
        // Sessão vencida (ou encerrada em outro aparelho): o app volta para o login.
        if (token && !ROTAS_DE_LOGIN.includes(caminho)) void apagarSessao('expirou');
        throw new ErroApi('sem-sessao', msg ?? 'Sua sessão terminou. Entre de novo.', 401);
      case resposta.status === 403:
        throw new ErroApi('proibido', msg ?? 'Sua conta não tem permissão para isso.', 403);
      case resposta.status === 400 || resposta.status === 409 || resposta.status === 413 || resposta.status === 429:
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
