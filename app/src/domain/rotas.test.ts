import { describe, expect, it } from 'vitest';

import { idDaRota, rotaDoLink } from './rotas';

describe('idDaRota', () => {
  it('aceita o número que veio na URL', () => {
    expect(idDaRota('42')).toBe(42);
    expect(idDaRota('1')).toBe(1);
  });

  it('recusa o que não é um ID: a tela mostra "não encontrado" sem chamar a API', () => {
    for (const texto of [undefined, '', 'abc', '0', '-3', '4.5', '1e3', ' 7', '99999999999999999999']) {
      expect(idDaRota(texto)).toBeNull();
    }
  });
});

describe('rotaDoLink (deep link)', () => {
  it('link do app: adotaai://pets/42 abre o pet 42', () => {
    expect(rotaDoLink('adotaai://pets/42')).toBe('/pets/42');
    expect(rotaDoLink('adotaai://pets/42/')).toBe('/pets/42');
    expect(rotaDoLink('adotaai://pets/42/editar')).toBe('/pets/42/editar');
    expect(rotaDoLink('adotaai://novo')).toBe('/novo');
    expect(rotaDoLink('adotaai://pets')).toBe('/pets');
  });

  it('link da versão web: usa só o caminho', () => {
    expect(rotaDoLink('https://exemplo.com.br/pets/7')).toBe('/pets/7');
    expect(rotaDoLink('http://localhost:5173/servidor')).toBe('/servidor');
  });

  it('ignora o que não é uma tela do app', () => {
    for (const link of ['adotaai://admin', 'adotaai://pets/abc', 'https://exemplo.com.br/', 'não é link']) {
      expect(rotaDoLink(link)).toBeNull();
    }
  });
});
