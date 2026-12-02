// Catálogo aberto (sem token) e "Quero adotar" (com token). O fetch é simulado.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buscarParaAdocao, listarInteressados, listarParaAdocao, quererAdotar } from './adocao-service';
import { ErroApi } from './http';

vi.mock('./config-servidor', () => ({
  obterUrlServidor: () => Promise.resolve('http://api.teste:3333'),
}));

// Sessão simulada: null = ninguém logado.
let token: string | null = null;
vi.mock('./sessao', () => ({
  tokenAtual: () => token,
  apagarSessao: vi.fn(() => Promise.resolve()),
}));

function respostaJson(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

const fetchFalso = vi.fn<typeof fetch>();

beforeEach(() => {
  token = null;
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function cabecalhos(chamada = 0): Record<string, string> {
  return (fetchFalso.mock.calls[chamada][1]?.headers ?? {}) as Record<string, string>;
}

describe('adocao-service', () => {
  it('catálogo sem login: GET /adocao com os filtros, sem Authorization, e foto com endereço completo', async () => {
    fetchFalso.mockResolvedValue(respostaJson(200, [{ id: 8, nome: 'Caramelo', fotoUrl: '/fotos/caramelo.jpg' }]));
    const lista = await listarParaAdocao({ busca: ' cara ', especie: 'cachorro' });
    expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste:3333/adocao?busca=cara&especie=cachorro');
    expect(cabecalhos().Authorization).toBeUndefined();
    expect(lista[0].fotoUrl).toBe('http://api.teste:3333/fotos/caramelo.jpg');
  });

  it('detalhe com login manda o token (a API responde se o pet é meu e o meu pedido)', async () => {
    token = 'abc';
    fetchFalso.mockResolvedValue(
      respostaJson(200, { id: 8, nome: 'Caramelo', fotoUrl: null, meu: false, pedido: null }),
    );
    await buscarParaAdocao(8);
    expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste:3333/adocao/8');
    expect(cabecalhos().Authorization).toBe('Bearer abc');
  });

  it('"Quero adotar" é POST /adocao/:id/interesse e devolve o contato', async () => {
    token = 'abc';
    const pedido = { criadoEm: '2026-12-02T18:00:00.000Z', contato: { nome: 'ONG Patinhas', telefone: '51999991234' } };
    fetchFalso.mockResolvedValue(respostaJson(201, pedido));
    expect(await quererAdotar(8)).toEqual(pedido);
    expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste:3333/adocao/8/interesse');
    expect(fetchFalso.mock.calls[0][1]?.method).toBe('POST');
  });

  it('pet que já foi adotado (404) vira ErroApi "nao-encontrado"', async () => {
    token = 'abc';
    fetchFalso.mockResolvedValue(respostaJson(404, { mensagem: 'Este pet não está mais disponível para adoção.' }));
    const erro = await quererAdotar(1).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect((erro as ErroApi).tipo).toBe('nao-encontrado');
  });

  it('o dono vê quem pediu: GET /pets/:id/interesses', async () => {
    token = 'abc';
    fetchFalso.mockResolvedValue(respostaJson(200, []));
    await listarInteressados(8);
    expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste:3333/pets/8/interesses');
  });
});
