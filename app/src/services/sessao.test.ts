// Integração sessão + HTTP: o token vai nas chamadas à nossa API, um 401 derruba a
// sessão (o app volta para o login) e o token nunca vai para APIs de terceiros.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Sessao } from '../domain/conta';

import { entrar } from './conta-service';
import { ErroApi, requisitar } from './http';
import { listarPets } from './pets-service';
import { assinarSessao, carregarSessao, guardarSessao, tokenAtual } from './sessao';

vi.mock('./config-servidor', () => ({
  obterUrlServidor: () => Promise.resolve('http://api.teste:3333'),
}));

const SESSAO: Sessao = {
  token: 'token-de-teste-123',
  usuario: { id: 7, nome: 'ONG Patinhas', email: 'p@x.com', telefone: '51988887777', papel: 'cliente', criadoEm: '' },
};

const fetchFalso = vi.fn<typeof fetch>();
const json = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const cabecalhos = (chamada: number) => fetchFalso.mock.calls[chamada][1]?.headers as Record<string, string>;

beforeEach(async () => {
  localStorage.clear();
  await carregarSessao();
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sessão e HTTP', () => {
  it('depois do login, as chamadas levam o token no cabeçalho Authorization', async () => {
    await guardarSessao(SESSAO);
    fetchFalso.mockResolvedValue(json(200, []));
    await listarPets();
    expect(cabecalhos(0).Authorization).toBe('Bearer token-de-teste-123');
  });

  it('a sessão fica guardada no aparelho e volta ao reabrir o app', async () => {
    await guardarSessao(SESSAO);
    expect(await carregarSessao()).toEqual(SESSAO);
  });

  it('401 numa chamada com login: apaga a sessão e avisa (o app volta para o Entrar)', async () => {
    await guardarSessao(SESSAO);
    const motivos: string[] = [];
    const parar = assinarSessao((_s, motivo) => motivos.push(motivo));
    fetchFalso.mockResolvedValue(json(401, { mensagem: 'Sua sessão terminou. Entre de novo.' }));

    const erro = (await listarPets().catch((e: unknown) => e)) as ErroApi;
    expect(erro.tipo).toBe('sem-sessao');
    await vi.waitFor(() => expect(motivos).toEqual(['expirou']));
    expect(tokenAtual()).toBeNull();
    expect(await carregarSessao()).toBeNull();
    parar();
  });

  it('401 no login quer dizer senha errada: mostra a mensagem do servidor', async () => {
    fetchFalso.mockResolvedValue(json(401, { mensagem: 'E-mail ou senha incorretos.' }));
    await expect(entrar('a@b.com', 'errada')).rejects.toThrow('E-mail ou senha incorretos.');
    const corpo = JSON.parse(String(fetchFalso.mock.calls[0][1]?.body)) as { email: string };
    expect(corpo.email).toBe('a@b.com');
  });

  it('o token nunca vai para uma API de terceiros (sugestão de raças)', async () => {
    await guardarSessao(SESSAO);
    fetchFalso.mockResolvedValue(json(200, { status: 'success', message: {} }));
    await requisitar('GET', '/api/breeds/list/all', { servidor: 'https://dog.ceo' });
    expect(cabecalhos(0).Authorization).toBeUndefined();
  });

  it('429 (muitas tentativas) vira erro com a mensagem do servidor', async () => {
    fetchFalso.mockResolvedValue(json(429, { mensagem: 'Muitas tentativas erradas. Tente de novo em 5 minutos.' }));
    const erro = (await entrar('a@b.com', 'x').catch((e: unknown) => e)) as ErroApi;
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.message).toMatch(/Muitas tentativas/);
  });
});
