// Confere método, URL e corpo de cada chamada e o tratamento das respostas. O fetch é simulado.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PetEntrada } from '../domain/pet';

import { ErroApi, TEMPO_LIMITE_MS } from './http';
import { alterarStatus, criarPet, excluirPet, listarPets } from './pets-service';

vi.mock('./config-servidor', () => ({
  obterUrlServidor: () => Promise.resolve('http://api.teste:3333'),
}));

const ENTRADA: PetEntrada = {
  nome: 'Bidu',
  especie: 'cachorro',
  sexo: 'macho',
  porte: 'pequeno',
  idadeAnos: 2,
  raca: '',
  dataResgate: '2026-01-10',
  telefone: '51999991234',
  descricao: 'Muito amigável e brincalhão.',
  vacinado: true,
  castrado: false,
};

function respostaJson(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

const fetchFalso = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pets-service', () => {
  it('GET monta os filtros na query string e completa a URL da foto', async () => {
    fetchFalso.mockResolvedValue(respostaJson(200, [{ id: 1, nome: 'Luna', fotoUrl: '/fotos/luna.jpg' }]));
    const pets = await listarPets({ busca: ' lu ', status: 'disponivel', especie: '' });
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe('http://api.teste:3333/pets?busca=lu&status=disponivel');
    expect(init?.method).toBe('GET');
    expect(pets[0].fotoUrl).toBe('http://api.teste:3333/fotos/luna.jpg');
  });

  it('POST envia o JSON do pet', async () => {
    fetchFalso.mockResolvedValue(respostaJson(201, { ...ENTRADA, id: 9, fotoUrl: null }));
    const pet = await criarPet(ENTRADA);
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe('http://api.teste:3333/pets');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(ENTRADA);
    expect(pet.id).toBe(9);
  });

  it('PATCH envia só o status; DELETE aceita 204 sem corpo', async () => {
    fetchFalso.mockResolvedValueOnce(respostaJson(200, { id: 3, status: 'adotado', fotoUrl: null }));
    await alterarStatus(3, 'adotado');
    expect(fetchFalso.mock.calls[0][1]?.method).toBe('PATCH');
    expect(JSON.parse(String(fetchFalso.mock.calls[0][1]?.body))).toEqual({ status: 'adotado' });

    fetchFalso.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(excluirPet(3)).resolves.toBeUndefined();
    expect(fetchFalso.mock.calls[1][0]).toBe('http://api.teste:3333/pets/3');
    expect(fetchFalso.mock.calls[1][1]?.method).toBe('DELETE');
  });

  it('servidor fora do ar vira ErroApi "sem-conexao", que pode ser tentado de novo', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'));
    const erro = await listarPets().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect((erro as ErroApi).tipo).toBe('sem-conexao');
    expect((erro as ErroApi).temporario).toBe(true);
  });

  it('servidor que para de responder durante o envio: em 10 s vira "tempo-esgotado"', async () => {
    vi.useFakeTimers();
    try {
      fetchFalso.mockImplementation(
        (_url, init) =>
          new Promise<Response>((_ok, falhar) => {
            init?.signal?.addEventListener('abort', () => falhar(new DOMException('Abortado', 'AbortError')));
          }),
      );
      const pedido = criarPet(ENTRADA).catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(TEMPO_LIMITE_MS);
      const erro = await pedido;
      expect(erro).toBeInstanceOf(ErroApi);
      expect(erro).toMatchObject({ tipo: 'tempo-esgotado', temporario: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('400 traz os erros de cada campo', async () => {
    fetchFalso.mockResolvedValue(
      respostaJson(400, { mensagem: 'Campos inválidos.', erros: { nome: 'Informe o nome.' } }),
    );
    const erro = (await criarPet(ENTRADA).catch((e: unknown) => e)) as ErroApi;
    expect(erro.tipo).toBe('validacao');
    expect(erro.erros).toEqual({ nome: 'Informe o nome.' });
    expect(erro.temporario).toBe(false);
  });

  it('500 não faz o fetch lançar erro: o serviço confere response.ok e lança ele mesmo', async () => {
    const resposta500 = respostaJson(500, { mensagem: 'Erro interno.' });
    // O fetch "deu certo" (resolveu com uma Response): a falha está só no status.
    expect(resposta500.ok).toBe(false);
    fetchFalso.mockResolvedValue(resposta500);

    await expect(listarPets()).rejects.toThrow('Erro interno.');
    const erro = (await criarPet(ENTRADA).catch((e: unknown) => e)) as ErroApi;
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.tipo).toBe('servidor');
    expect(erro.status).toBe(500);
    // Falha do servidor é temporária: o app oferece "Tentar novamente" / fila de envio.
    expect(erro.temporario).toBe(true);
  });

  it('404 vira "nao-encontrado"; 502 do túnel vira "servidor"; HTML vira "resposta-invalida"', async () => {
    fetchFalso.mockResolvedValueOnce(respostaJson(404, { mensagem: 'Pet não encontrado.' }));
    expect(((await excluirPet(99).catch((e: unknown) => e)) as ErroApi).tipo).toBe('nao-encontrado');

    fetchFalso.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    expect(((await listarPets().catch((e: unknown) => e)) as ErroApi).tipo).toBe('servidor');

    fetchFalso.mockResolvedValueOnce(new Response('<html>outro site</html>', { status: 200 }));
    expect(((await listarPets().catch((e: unknown) => e)) as ErroApi).tipo).toBe('resposta-invalida');
  });
});
