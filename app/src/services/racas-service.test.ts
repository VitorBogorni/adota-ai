// URL das APIs públicas, conversão da resposta, cache e falhas.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ErroApi } from './http';
import { limparCacheDeRacas, listarRacas } from './racas-service';

function respostaJson(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

const fetchFalso = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
  limparCacheDeRacas();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('racas-service', () => {
  it('cães: GET na dog.ceo e converte a resposta', async () => {
    fetchFalso.mockResolvedValue(
      respostaJson(200, { status: 'success', message: { labrador: [], german: ['shepherd'] } }),
    );
    const racas = await listarRacas('cachorro');
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe('https://dog.ceo/api/breeds/list/all');
    expect(init?.method).toBe('GET');
    expect(racas).toEqual(['SRD (vira-lata)', 'Labrador', 'Pastor Alemão']);
  });

  it('gatos: GET na catfact.ninja (uma página com todas) e converte', async () => {
    fetchFalso.mockResolvedValue(respostaJson(200, { data: [{ breed: 'Siamese' }, { breed: 'Persian' }] }));
    const racas = await listarRacas('gato');
    expect(fetchFalso.mock.calls[0][0]).toBe('https://catfact.ninja/breeds?limit=200');
    expect(racas).toEqual(['SRD (sem raça definida)', 'Persa', 'Siamês']);
  });

  it('guarda a lista: a segunda chamada não vai à rede', async () => {
    fetchFalso.mockResolvedValue(respostaJson(200, { status: 'success', message: { labrador: [] } }));
    await listarRacas('cachorro');
    await listarRacas('cachorro');
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('sem internet: ErroApi temporário que cita a fonte, e a falha não fica guardada', async () => {
    fetchFalso.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const erro = await listarRacas('cachorro').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect((erro as ErroApi).tipo).toBe('sem-conexao');
    expect((erro as ErroApi).temporario).toBe(true);
    expect((erro as ErroApi).message).toContain('dog.ceo');

    fetchFalso.mockResolvedValueOnce(respostaJson(200, { status: 'success', message: { labrador: [] } }));
    await expect(listarRacas('cachorro')).resolves.toContain('Labrador');
  });

  it('resposta fora do formato esperado vira resposta-invalida', async () => {
    fetchFalso.mockResolvedValue(respostaJson(200, { status: 'error', message: 'x' }));
    await expect(listarRacas('cachorro')).rejects.toMatchObject({ tipo: 'resposta-invalida' });
  });
});
