import { describe, expect, it, vi } from 'vitest';

import { voltarOuIr } from './navegacao';

function roteador(podeVoltar: boolean, pushedByRoute?: string) {
  return {
    canGoBack: () => podeVoltar,
    goBack: vi.fn(),
    push: vi.fn(),
    routeInfo: { id: 'x', pathname: '/pets/9', pushedByRoute },
  };
}

describe('voltarOuIr', () => {
  it('volta quando a tela foi aberta por outra (lista → detalhe)', () => {
    const r = roteador(true, '/pets');
    voltarOuIr(r, '/pets');
    expect(r.goBack).toHaveBeenCalledOnce();
    expect(r.push).not.toHaveBeenCalled();
  });

  it('sem quem abriu a tela (troca de aba + replace), vai para a rota em vez de ficar parado', () => {
    const r = roteador(true, undefined);
    voltarOuIr(r, '/pets');
    expect(r.goBack).not.toHaveBeenCalled();
    expect(r.push).toHaveBeenCalledWith('/pets', 'root', 'replace');
  });

  it('sem histórico (link direto), vai para a rota', () => {
    const r = roteador(false, undefined);
    voltarOuIr(r, '/adotar');
    expect(r.push).toHaveBeenCalledWith('/adotar', 'root', 'replace');
  });
});
