import { afterEach, describe, expect, it, vi } from 'vitest';

import { gerarIdCliente } from './fila';

const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('gerarIdCliente', () => {
  it('gera um UUID v4 diferente a cada chamada', () => {
    const a = gerarIdCliente();
    const b = gerarIdCliente();
    expect(a).toMatch(FORMATO_UUID);
    expect(b).toMatch(FORMATO_UUID);
    expect(a).not.toBe(b);
  });

  it('funciona sem crypto.randomUUID (página aberta por http no IP da rede)', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    expect(gerarIdCliente()).toMatch(FORMATO_UUID);
  });
});
