// No navegador (e no jsdom) o Preferences grava no localStorage.

import { beforeEach, describe, expect, it } from 'vitest';

import { lerJson, lerTexto, remover, salvarJson, salvarTexto } from './armazenamento';

beforeEach(() => {
  localStorage.clear();
});

describe('armazenamento (Preferences)', () => {
  it('chave que não existe volta null', async () => {
    expect(await lerTexto('nao-existe')).toBeNull();
    expect(await lerJson('nao-existe')).toBeNull();
  });

  it('texto vazio é um valor guardado, diferente de null', async () => {
    await salvarTexto('rascunho', '');
    const value = await lerTexto('rascunho');
    expect(value).toBe('');
    expect(value !== null).toBe(true); // existe...
    expect(Boolean(value)).toBe(false); // ...mas "if (value)" diria que não
  });

  it('grava, lê e remove JSON', async () => {
    await salvarJson('fila', [{ id: 1 }]);
    expect(await lerJson('fila')).toEqual([{ id: 1 }]);
    await remover('fila');
    expect(await lerJson('fila')).toBeNull();
  });

  it('JSON corrompido não derruba o app: volta null', async () => {
    await salvarTexto('fila', '{quebrado');
    expect(await lerJson('fila')).toBeNull();
  });
});
