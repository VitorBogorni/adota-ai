import { describe, expect, it } from 'vitest';

import { FORM_VAZIO } from './pet';
import type { Rascunho } from './rascunho';
import { decidirRascunho, formVazio } from './rascunho';

const RASCUNHO: Rascunho = {
  form: { ...FORM_VAZIO, nome: 'Rascunhinho' },
  foto: null,
  salvoEm: '2026-12-02T10:00:00.000Z',
  idCliente: 'abc12345',
};

describe('decidirRascunho (leitura assíncrona do Preferences)', () => {
  it('sem rascunho guardado, ou guardado vazio: não faz nada', () => {
    expect(decidirRascunho(null, false)).toEqual({ acao: 'nada' });
    expect(decidirRascunho({ ...RASCUNHO, form: FORM_VAZIO }, false)).toEqual({ acao: 'nada' });
  });

  it('a pessoa ainda não digitou nada quando a leitura terminou: restaura', () => {
    expect(decidirRascunho(RASCUNHO, false)).toEqual({ acao: 'restaurar', rascunho: RASCUNHO });
  });

  it('a pessoa digitou enquanto o rascunho carregava: não passa por cima, oferece recuperar', () => {
    expect(decidirRascunho(RASCUNHO, true)).toEqual({ acao: 'oferecer', rascunho: RASCUNHO });
  });
});

describe('formVazio', () => {
  it('só a foto já conta como preenchido', () => {
    expect(formVazio(FORM_VAZIO, null)).toBe(true);
    expect(formVazio(FORM_VAZIO, 'data:image/jpeg;base64,xyz')).toBe(false);
    expect(formVazio({ ...FORM_VAZIO, vacinado: true }, null)).toBe(false);
  });
});
