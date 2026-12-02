import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Pet, PetEntrada } from '../domain/pet';

import { ErroApi } from './http';

const memoria = new Map<string, string>();
vi.mock('../adapters/armazenamento', () => ({
  lerJson: (chave: string) => Promise.resolve(memoria.has(chave) ? JSON.parse(memoria.get(chave)!) : null),
  salvarJson: (chave: string, valor: unknown) => {
    memoria.set(chave, JSON.stringify(valor));
    return Promise.resolve();
  },
}));

const criarPet = vi.fn<(dados: PetEntrada) => Promise<Pet>>();
vi.mock('./pets-service', () => ({ criarPet: (dados: PetEntrada) => criarPet(dados) }));

const { assinarFila, enfileirar, lerFila, removerDaFila, sincronizarFila } = await import('./fila-envio');

function entrada(nome: string, idCliente: string): PetEntrada & { idCliente: string } {
  return {
    idCliente,
    nome,
    especie: 'gato',
    sexo: 'macho',
    porte: 'medio',
    idadeAnos: 1,
    raca: '',
    dataResgate: '2026-11-20',
    telefone: '51988887777',
    descricao: 'Gato tranquilo, gosta de colo.',
    vacinado: false,
    castrado: false,
  };
}

function petDe(dados: PetEntrada, id: number): Pet {
  return {
    ...dados,
    id,
    donoId: 1,
    donoNome: 'ONG Teste',
    status: 'disponivel',
    fotoUrl: null,
    criadoEm: '',
    atualizadoEm: '',
    adotadoEm: null,
  };
}

beforeEach(() => {
  memoria.clear();
  criarPet.mockReset();
});

describe('fila de envio', () => {
  it('guarda no aparelho e avisa quem acompanha a fila', async () => {
    const ouvinte = vi.fn();
    const parar = assinarFila(ouvinte);
    await enfileirar(entrada('Tobias', 'id-1'));
    parar();

    const fila = await lerFila();
    expect(fila).toHaveLength(1);
    expect(fila[0]).toMatchObject({ idCliente: 'id-1', tentativas: 0, recusado: false });
    expect(fila[0].dados.nome).toBe('Tobias');
    expect(ouvinte).toHaveBeenLastCalledWith(fila);
  });

  it('o mesmo cadastro (mesmo idCliente) não entra duas vezes', async () => {
    await enfileirar(entrada('Tobias', 'id-1'));
    await enfileirar(entrada('Tobias II', 'id-1'));
    const fila = await lerFila();
    expect(fila).toHaveLength(1);
    expect(fila[0].dados.nome).toBe('Tobias II');
  });

  it('envia na ordem de chegada, com o idCliente, e tira da fila o que o servidor confirmou', async () => {
    await enfileirar(entrada('Primeiro', 'id-1'));
    await enfileirar(entrada('Segundo', 'id-2'));
    criarPet.mockImplementation((dados) => Promise.resolve(petDe(dados, dados.nome === 'Primeiro' ? 10 : 11)));

    const resultado = await sincronizarFila();

    expect(criarPet.mock.calls.map(([d]) => (d as PetEntrada & { idCliente: string }).idCliente)).toEqual([
      'id-1',
      'id-2',
    ]);
    expect(resultado.enviados.map((p) => p.id)).toEqual([10, 11]);
    expect(resultado.erro).toBeNull();
    expect(await lerFila()).toEqual([]);
  });

  it('sem conexão: para no primeiro, mantém tudo, conta a tentativa e guarda o motivo', async () => {
    await enfileirar(entrada('Primeiro', 'id-1'));
    await enfileirar(entrada('Segundo', 'id-2'));
    criarPet.mockRejectedValue(new ErroApi('sem-conexao', 'Sem conexão com o servidor.'));

    const resultado = await sincronizarFila();

    expect(criarPet).toHaveBeenCalledTimes(1);
    expect(resultado.enviados).toEqual([]);
    expect(resultado.erro?.tipo).toBe('sem-conexao');
    const fila = await lerFila();
    expect(fila).toHaveLength(2);
    expect(fila[0]).toMatchObject({ tentativas: 1, ultimoErro: 'Sem conexão com o servidor.', recusado: false });
    expect(fila[0].ultimaTentativaEm).toEqual(expect.any(String));
  });

  it('recusado pelo servidor (400): marca, segue para o próximo e não reenvia depois', async () => {
    await enfileirar(entrada('Ruim', 'id-1'));
    await enfileirar(entrada('Bom', 'id-2'));
    criarPet.mockImplementation((dados) =>
      dados.nome === 'Ruim'
        ? Promise.reject(new ErroApi('validacao', 'Alguns campos estão inválidos.', 400, { telefone: 'Inválido.' }))
        : Promise.resolve(petDe(dados, 12)),
    );

    const resultado = await sincronizarFila();
    expect(resultado.enviados.map((p) => p.nome)).toEqual(['Bom']);
    expect(resultado.recusados.map((i) => i.idCliente)).toEqual(['id-1']);
    const fila = await lerFila();
    expect(fila).toHaveLength(1);
    expect(fila[0]).toMatchObject({ idCliente: 'id-1', recusado: true, ultimoErro: 'Alguns campos estão inválidos.' });
    expect(fila[0].errosCampos).toEqual({ telefone: 'Inválido.' });

    criarPet.mockClear();
    await sincronizarFila();
    expect(criarPet).not.toHaveBeenCalled();
  });

  it('duas sincronizações ao mesmo tempo não mandam o mesmo cadastro duas vezes', async () => {
    await enfileirar(entrada('Tobias', 'id-1'));
    criarPet.mockImplementation((dados) => Promise.resolve(petDe(dados, 13)));
    await Promise.all([sincronizarFila(), sincronizarFila()]);
    expect(criarPet).toHaveBeenCalledTimes(1);
  });

  it('removerDaFila descarta um item', async () => {
    await enfileirar(entrada('Tobias', 'id-1'));
    await removerDaFila('id-1');
    expect(await lerFila()).toEqual([]);
  });
});
