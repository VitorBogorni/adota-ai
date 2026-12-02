import { describe, expect, it } from 'vitest';

import { idDaRota, redirecionamento, rotaDoLink, rotaParaAbrir } from './rotas';

describe('redirecionamento (URL fora das telas da área)', () => {
  it('sem login: catálogo, Entrar e Criar conta abrem; "/" vai para o catálogo', () => {
    for (const c of ['/adotar', '/adotar/8', '/entrar', '/criar-conta', '/adotar/']) {
      expect(redirecionamento(c, 'publica')).toBeNull();
    }
    expect(redirecionamento('/', 'publica')).toBe('/adotar');
  });

  it('sem login: telas da conta e desconhecidas vão para o Entrar', () => {
    for (const c of ['/pets', '/pets/1', '/novo', '/conta', '/contas', '/xyz']) {
      expect(redirecionamento(c, 'publica')).toBe('/entrar');
    }
  });

  it('com login: telas da conta abrem; "/", Entrar e desconhecidas vão para os pets', () => {
    for (const c of ['/adotar', '/adotar/8', '/pets', '/pets/9', '/pets/9/editar', '/novo', '/conta']) {
      expect(redirecionamento(c, 'cliente')).toBeNull();
    }
    for (const c of ['/', '/entrar', '/criar-conta', '/xyz']) {
      expect(redirecionamento(c, 'cliente')).toBe('/pets');
    }
  });

  it('a aba Contas é só do administrador', () => {
    expect(redirecionamento('/contas', 'admin')).toBeNull();
    expect(redirecionamento('/contas', 'cliente')).toBe('/pets');
  });
});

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

  it('link de um pet do catálogo (adotaai://adotar/8) abre mesmo sem login', () => {
    expect(rotaDoLink('adotaai://adotar/8')).toBe('/adotar/8');
    expect(rotaDoLink('adotaai://adotar')).toBe('/adotar');
    expect(rotaDoLink('https://caraxes.com.br/adotar/8')).toBe('/adotar/8');
    expect(rotaDoLink('adotaai://adotar/abc')).toBeNull();
  });

  it('não depende de como o WebView lê o link (Chrome 129 x 130+)', () => {
    // Variações que chegam de apps, notificações e versões diferentes do WebView.
    expect(rotaDoLink('adotaai:///pets/3')).toBe('/pets/3');
    expect(rotaDoLink('adotaai:pets/3')).toBe('/pets/3');
    expect(rotaDoLink('ADOTAAI://pets/3')).toBe('/pets/3');
    expect(rotaDoLink('adotaai://pets/3?origem=notificacao#topo')).toBe('/pets/3');
    expect(rotaDoLink(' adotaai://pets/3 ')).toBe('/pets/3');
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

describe('rotaParaAbrir (link com o app aberto)', () => {
  it('navega para a tela do link', () => {
    expect(rotaParaAbrir('adotaai://pets/8', '/pets')).toBe('/pets/8');
  });

  it('não navega de novo se o app já está na tela do link (o Android entrega o link duas vezes)', () => {
    expect(rotaParaAbrir('adotaai://pets/8', '/pets/8')).toBeNull();
    expect(rotaParaAbrir('adotaai://pets/8', '/pets/8/')).toBeNull();
  });

  it('ignora link que não é de uma tela do app', () => {
    expect(rotaParaAbrir('adotaai://admin', '/pets')).toBeNull();
  });
});
