// Testes da API com o test runner nativo do Node (npm test).
// Cada bloco sobe a API numa porta livre, com uma pasta de dados temporária.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { criarApp } from '../src/app.js';
import { validarNovaConta, validarPet } from '../src/validacao.js';

const PET_VALIDO = {
  nome: 'Bidu',
  especie: 'cachorro',
  sexo: 'macho',
  porte: 'pequeno',
  idadeAnos: 2,
  raca: '',
  dataResgate: '2026-01-10',
  telefone: '(51) 99999-1234',
  descricao: 'Cachorro muito amigável e brincalhão.',
  vacinado: true,
  castrado: false,
};

const ADMIN = { email: 'admin@adotaai.com.br', senha: 'Admin-teste-123' };
const CLIENTE = { nome: 'ONG Patinhas', email: 'Patinhas@Exemplo.com.br', telefone: '(51) 98888-7777', senha: 'patinhas2026' };

// 1x1 pixel JPEG
const FOTO =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAA/9k=';

/** Sobe a API numa pasta temporária e devolve helpers de requisição. */
function subirApi() {
  const ctx = {};
  before(async () => {
    ctx.pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'adota-ai-'));
    const { app } = criarApp({ pastaDados: ctx.pasta, log: false, admin: { senha: ADMIN.senha } });
    await new Promise((ok) => {
      ctx.servidor = app.listen(0, '127.0.0.1', ok);
    });
    ctx.base = `http://127.0.0.1:${ctx.servidor.address().port}`;
  });
  after(() => {
    ctx.servidor.close();
    fs.rmSync(ctx.pasta, { recursive: true, force: true });
  });

  /** fetch com JSON e, se vier, o token. */
  ctx.req = (metodo, caminho, { corpo, token } = {}) =>
    fetch(`${ctx.base}${caminho}`, {
      method: metodo,
      headers: {
        ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });

  ctx.entrar = async ({ email, senha }) => {
    const r = await ctx.req('POST', '/auth/entrar', { corpo: { email, senha } });
    assert.equal(r.status, 200, `login de ${email}`);
    return (await r.json()).token;
  };
  return ctx;
}

describe('API /pets (administrador vê os pets de exemplo)', () => {
  const api = subirApi();
  let token;
  before(async () => {
    token = await api.entrar(ADMIN);
  });
  const req = (metodo, caminho, corpo) => api.req(metodo, caminho, { corpo, token });

  it('sem login, /pets responde 401', async () => {
    const r = await api.req('GET', '/pets');
    assert.equal(r.status, 401);
    assert.match((await r.json()).mensagem, /Entre de novo/);
  });

  it('GET /pets devolve os pets de exemplo, mais recentes primeiro, com o nome do dono', async () => {
    const r = await req('GET', '/pets');
    assert.equal(r.status, 200);
    const pets = await r.json();
    assert.equal(pets.length, 8);
    assert.equal(pets[0].nome, 'Caramelo');
    assert.equal(pets[0].donoNome, 'Administrador Adota Aí');
  });

  it('GET /pets filtra por status, espécie e busca sem acento', async () => {
    const adotados = await (await req('GET', '/pets?status=adotado')).json();
    assert.deepEqual(adotados.map((p) => p.nome).sort(), ['Frajola', 'Mel']);
    const gatos = await (await req('GET', '/pets?especie=gato&status=disponivel')).json();
    assert.deepEqual(gatos.map((p) => p.nome).sort(), ['Luna', 'Nina']);
    const busca = await (await req('GET', '/pets?busca=pacoca')).json();
    assert.deepEqual(busca.map((p) => p.nome), ['Paçoca']);
  });

  it('POST cria (201), com foto, e normaliza o telefone', async () => {
    const r = await req('POST', '/pets', { ...PET_VALIDO, foto: FOTO });
    assert.equal(r.status, 201);
    const pet = await r.json();
    assert.equal(pet.status, 'disponivel');
    assert.equal(pet.telefone, '51999991234');
    assert.match(pet.fotoUrl, /^\/fotos\/pet-\d+-\d+\.jpg$/);
    const foto = await fetch(`${api.base}${pet.fotoUrl}`);
    assert.equal(foto.status, 200);
  });

  it('POST inválido devolve 400 com o erro de cada campo', async () => {
    const r = await req('POST', '/pets', { ...PET_VALIDO, nome: 'B', idadeAnos: 40, telefone: '123' });
    assert.equal(r.status, 400);
    const corpo = await r.json();
    assert.deepEqual(Object.keys(corpo.erros).sort(), ['idadeAnos', 'nome', 'telefone']);
  });

  it('PUT troca o cadastro e PATCH muda só o status', async () => {
    const criado = await (await req('POST', '/pets', PET_VALIDO)).json();

    const put = await req('PUT', `/pets/${criado.id}`, { ...PET_VALIDO, nome: 'Bidu Junior', castrado: true });
    assert.equal(put.status, 200);
    const editado = await put.json();
    assert.equal(editado.nome, 'Bidu Junior');
    assert.equal(editado.castrado, true);
    assert.equal(editado.status, 'disponivel');

    const patch = await req('PATCH', `/pets/${criado.id}`, { status: 'adotado' });
    assert.equal(patch.status, 200);
    const adotado = await patch.json();
    assert.equal(adotado.status, 'adotado');
    assert.ok(adotado.adotadoEm);

    const patchErrado = await req('PATCH', `/pets/${criado.id}`, { nome: 'X' });
    assert.equal(patchErrado.status, 400);
  });

  it('DELETE exclui (204) e depois o GET dá 404', async () => {
    const criado = await (await req('POST', '/pets', PET_VALIDO)).json();
    const del = await req('DELETE', `/pets/${criado.id}`);
    assert.equal(del.status, 204);
    const get = await req('GET', `/pets/${criado.id}`);
    assert.equal(get.status, 404);
    const delDeNovo = await req('DELETE', `/pets/${criado.id}`);
    assert.equal(delDeNovo.status, 404);
  });

  it('foto em formato inválido vira erro do campo foto', async () => {
    const r = await req('POST', '/pets', { ...PET_VALIDO, foto: 'data:text/plain;base64,aGVsbG8=' });
    assert.equal(r.status, 400);
    assert.ok((await r.json()).erros.foto);
  });

  // Se o 1º envio chegou e só a resposta se perdeu, o reenvio da fila não pode duplicar.
  it('POST repetido com o mesmo idCliente devolve o mesmo pet (200), sem duplicar', async () => {
    const corpo = { ...PET_VALIDO, nome: 'Repetido', idCliente: 'c0ffee00-1234-4abc-8def-0123456789ab' };
    const r1 = await req('POST', '/pets', corpo);
    assert.equal(r1.status, 201);
    const p1 = await r1.json();
    const r2 = await req('POST', '/pets', corpo);
    assert.equal(r2.status, 200);
    const p2 = await r2.json();
    assert.equal(p2.id, p1.id);
    const lista = await (await req('GET', '/pets?busca=Repetido')).json();
    assert.equal(lista.length, 1);
    assert.equal('idCliente' in p1, false, 'o idCliente é controle interno, não volta no pet');
  });

  it('POST recusa idCliente fora do formato', async () => {
    const r = await req('POST', '/pets', { ...PET_VALIDO, idCliente: 'x' });
    assert.equal(r.status, 400);
    assert.ok((await r.json()).erros.idCliente);
  });
});

describe('API /auth e contas', () => {
  const api = subirApi();

  it('cliente cria a conta (201), recebe o token e o e-mail fica em minúsculas', async () => {
    const r = await api.req('POST', '/auth/cadastro', { corpo: CLIENTE });
    assert.equal(r.status, 201);
    const { token, usuario } = await r.json();
    assert.ok(token.length >= 40);
    assert.equal(usuario.email, 'patinhas@exemplo.com.br');
    assert.equal(usuario.papel, 'cliente');
    assert.equal(usuario.telefone, '51988887777');
    assert.equal('senhaHash' in usuario, false, 'a senha nunca volta');

    const eu = await api.req('GET', '/auth/eu', { token });
    assert.equal(eu.status, 200);
    assert.equal((await eu.json()).nome, 'ONG Patinhas');
  });

  it('e-mail repetido dá 409; campos inválidos dão 400 com o erro de cada um', async () => {
    const repetido = await api.req('POST', '/auth/cadastro', { corpo: { ...CLIENTE, email: 'PATINHAS@exemplo.com.br' } });
    assert.equal(repetido.status, 409);
    assert.ok((await repetido.json()).erros.email);

    const invalido = await api.req('POST', '/auth/cadastro', { corpo: { nome: 'A', email: 'x', telefone: '1', senha: 'curta' } });
    assert.equal(invalido.status, 400);
    assert.deepEqual(Object.keys((await invalido.json()).erros).sort(), ['email', 'nome', 'senha', 'telefone']);
  });

  it('login: senha errada dá 401 sem dizer se o e-mail existe; certa dá token', async () => {
    const errada = await api.req('POST', '/auth/entrar', { corpo: { email: CLIENTE.email, senha: 'errada123' } });
    assert.equal(errada.status, 401);
    const semConta = await api.req('POST', '/auth/entrar', { corpo: { email: 'ninguem@x.com', senha: 'errada123' } });
    assert.equal(semConta.status, 401);
    assert.deepEqual(await errada.json(), await semConta.json());
    assert.ok(await api.entrar(CLIENTE));
  });

  it('cliente vê e mexe só nos próprios pets; pet dos outros responde 404', async () => {
    const token = await api.entrar(CLIENTE);
    assert.deepEqual(await (await api.req('GET', '/pets', { token })).json(), [], 'conta nova começa sem pets');

    const meu = await (await api.req('POST', '/pets', { token, corpo: { ...PET_VALIDO, nome: 'Tobias' } })).json();
    assert.equal(meu.donoNome, 'ONG Patinhas');
    const lista = await (await api.req('GET', '/pets', { token })).json();
    assert.deepEqual(lista.map((p) => p.nome), ['Tobias']);

    // Pet 1 é do administrador (exemplo).
    assert.equal((await api.req('GET', '/pets/1', { token })).status, 404);
    assert.equal((await api.req('PATCH', '/pets/1', { token, corpo: { status: 'adotado' } })).status, 404);
    assert.equal((await api.req('DELETE', '/pets/1', { token })).status, 404);

    // O administrador vê o pet do cliente.
    const tokenAdmin = await api.entrar(ADMIN);
    const doCliente = await api.req('GET', `/pets/${meu.id}`, { token: tokenAdmin });
    assert.equal(doCliente.status, 200);
    assert.equal((await doCliente.json()).donoNome, 'ONG Patinhas');
  });

  it('/contas: só o administrador; mostra quantos pets cada conta tem', async () => {
    const tokenCliente = await api.entrar(CLIENTE);
    assert.equal((await api.req('GET', '/contas', { token: tokenCliente })).status, 403);

    const contas = await (await api.req('GET', '/contas', { token: await api.entrar(ADMIN) })).json();
    const cliente = contas.find((c) => c.email === 'patinhas@exemplo.com.br');
    assert.equal(cliente.pets, 1);
    assert.equal(contas.find((c) => c.papel === 'admin').pets, 8);
    assert.equal(contas.some((c) => 'senhaHash' in c), false);
  });

  it('trocar a senha: exige a atual, derruba as outras sessões e mantém a de quem trocou', async () => {
    const outraSessao = await api.entrar(CLIENTE);
    const token = await api.entrar(CLIENTE);

    const errada = await api.req('PUT', '/auth/senha', { token, corpo: { senhaAtual: 'nao-e-essa1', novaSenha: 'novaSenha2026' } });
    assert.equal(errada.status, 400);

    const ok = await api.req('PUT', '/auth/senha', { token, corpo: { senhaAtual: CLIENTE.senha, novaSenha: 'novaSenha2026' } });
    assert.equal(ok.status, 204);
    assert.equal((await api.req('GET', '/auth/eu', { token })).status, 200);
    assert.equal((await api.req('GET', '/auth/eu', { token: outraSessao })).status, 401);
    assert.ok(await api.entrar({ email: CLIENTE.email, senha: 'novaSenha2026' }));
    CLIENTE.senha = 'novaSenha2026';
  });

  it('sair encerra a sessão: o mesmo token deixa de valer', async () => {
    const token = await api.entrar(CLIENTE);
    assert.equal((await api.req('POST', '/auth/sair', { token })).status, 204);
    assert.equal((await api.req('GET', '/pets', { token })).status, 401);
  });

  it('5 senhas erradas seguidas bloqueiam o login daquele e-mail (429)', async () => {
    const corpo = { email: 'admin@adotaai.com.br', senha: 'chute-errado-1' };
    for (let i = 0; i < 5; i++) assert.equal((await api.req('POST', '/auth/entrar', { corpo })).status, 401);
    const bloqueado = await api.req('POST', '/auth/entrar', { corpo: { ...corpo, senha: ADMIN.senha } });
    assert.equal(bloqueado.status, 429);
    assert.match((await bloqueado.json()).mensagem, /Muitas tentativas/);
  });
});

describe('API /adocao (catálogo aberto; pedir para adotar exige login)', () => {
  const api = subirApi();
  const ADOTANTE = { nome: 'Ana Souza', email: 'ana@exemplo.com.br', telefone: '(51) 97777-6666', senha: 'ana12345' };
  const OUTRA = { nome: 'Bruno Lima', email: 'bruno@exemplo.com.br', telefone: '(51) 96666-5555', senha: 'bruno1234' };
  let tokenAna;
  let tokenBruno;
  before(async () => {
    tokenAna = (await (await api.req('POST', '/auth/cadastro', { corpo: ADOTANTE })).json()).token;
    tokenBruno = (await (await api.req('POST', '/auth/cadastro', { corpo: OUTRA })).json()).token;
  });

  it('sem login, GET /adocao lista só os disponíveis, de todas as contas, sem telefone', async () => {
    const r = await api.req('GET', '/adocao');
    assert.equal(r.status, 200);
    const lista = await r.json();
    assert.deepEqual(lista.map((p) => p.nome).sort(), ['Caramelo', 'Luna', 'Nina', 'Paçoca', 'Pipoca', 'Thor']);
    for (const pet of lista) {
      assert.equal('telefone' in pet, false, `${pet.nome} sem telefone`);
      assert.equal('donoId' in pet, false, `${pet.nome} sem donoId`);
      assert.equal(pet.donoNome, 'Administrador Adota Aí');
    }
  });

  it('GET /adocao filtra por espécie e busca; espécie inválida dá 400', async () => {
    const gatos = await (await api.req('GET', '/adocao?especie=gato')).json();
    assert.deepEqual(gatos.map((p) => p.nome).sort(), ['Luna', 'Nina']);
    const busca = await (await api.req('GET', '/adocao?busca=pacoca')).json();
    assert.deepEqual(busca.map((p) => p.nome), ['Paçoca']);
    assert.equal((await api.req('GET', '/adocao?especie=peixe')).status, 400);
  });

  it('GET /adocao/:id: disponível abre sem login; adotado ou inexistente dá 404', async () => {
    const r = await api.req('GET', '/adocao/8');
    assert.equal(r.status, 200);
    const pet = await r.json();
    assert.equal(pet.nome, 'Caramelo');
    assert.equal(pet.meu, false);
    assert.equal(pet.pedido, null);
    assert.equal('telefone' in pet, false);
    assert.equal((await api.req('GET', '/adocao/1')).status, 404, 'Frajola já foi adotado');
    assert.equal((await api.req('GET', '/adocao/999')).status, 404);
    assert.equal((await api.req('GET', '/adocao/abc')).status, 400);
  });

  it('"Quero adotar" sem login dá 401', async () => {
    assert.equal((await api.req('POST', '/adocao/8/interesse')).status, 401);
  });

  it('com login: pedido criado (201) com o contato; repetir devolve o mesmo (200)', async () => {
    const r = await api.req('POST', '/adocao/8/interesse', { token: tokenAna });
    assert.equal(r.status, 201);
    const pedido = await r.json();
    assert.deepEqual(pedido.contato, { nome: 'Administrador Adota Aí', telefone: '51990000001' });

    const repetido = await api.req('POST', '/adocao/8/interesse', { token: tokenAna });
    assert.equal(repetido.status, 200);
    assert.equal((await repetido.json()).criadoEm, pedido.criadoEm);

    // O detalhe, com o token, mostra o pedido; sem token, não.
    const comToken = await (await api.req('GET', '/adocao/8', { token: tokenAna })).json();
    assert.equal(comToken.pedido.contato.telefone, '51990000001');
    assert.equal((await (await api.req('GET', '/adocao/8')).json()).pedido, null);
  });

  it('dono não pede o próprio pet (409); pet adotado não recebe pedido (404)', async () => {
    const meu = await (await api.req('POST', '/pets', { token: tokenBruno, corpo: PET_VALIDO })).json();
    const detalhe = await (await api.req('GET', `/adocao/${meu.id}`, { token: tokenBruno })).json();
    assert.equal(detalhe.meu, true);
    assert.equal((await api.req('POST', `/adocao/${meu.id}/interesse`, { token: tokenBruno })).status, 409);
    assert.equal((await api.req('POST', '/adocao/1/interesse', { token: tokenAna })).status, 404);
  });

  it('o dono (e o administrador) vê quem pediu; outra conta recebe 404', async () => {
    const tokenAdmin = await api.entrar(ADMIN);
    const r = await api.req('GET', '/pets/8/interesses', { token: tokenAdmin });
    assert.equal(r.status, 200);
    const lista = await r.json();
    assert.deepEqual(
      lista.map(({ nome, email, telefone }) => ({ nome, email, telefone })),
      [{ nome: 'Ana Souza', email: 'ana@exemplo.com.br', telefone: '51977776666' }],
    );
    const pet = await (await api.req('GET', '/pets/8', { token: tokenAdmin })).json();
    assert.equal(pet.interessados, 1);
    assert.equal((await api.req('GET', '/pets/8/interesses', { token: tokenAna })).status, 404);
    assert.equal((await api.req('GET', '/pets/8/interesses')).status, 401);
  });

  it('marcar como adotado tira o pet do catálogo', async () => {
    const tokenAdmin = await api.entrar(ADMIN);
    await api.req('PATCH', '/pets/8', { token: tokenAdmin, corpo: { status: 'adotado' } });
    const lista = await (await api.req('GET', '/adocao')).json();
    assert.equal(lista.some((p) => p.id === 8), false);
    assert.equal((await api.req('GET', '/adocao/8', { token: tokenAna })).status, 404);
  });
});

describe('administrador no primeiro uso', () => {
  it('sem ADMIN_SENHA, sorteia a senha e grava em acesso-admin.txt', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'adota-ai-'));
    try {
      const { repo } = criarApp({ pastaDados: pasta, log: false });
      const arquivo = path.join(pasta, 'acesso-admin.txt');
      assert.equal(repo.adminCriado().arquivo, arquivo);
      const senha = /Senha: (\S+)/.exec(fs.readFileSync(arquivo, 'utf8'))[1];
      assert.equal(senha.length, 12);
      assert.ok(repo.autenticar('admin@adotaai.com.br', senha));
    } finally {
      fs.rmSync(pasta, { recursive: true, force: true });
    }
  });

  it('banco antigo (sem contas): cria o admin e passa os pets existentes para ele', async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'adota-ai-'));
    try {
      const antigo = { proximoId: 2, pets: [{ id: 1, nome: 'Velho', criadoEm: '2026-01-01T00:00:00.000Z' }], idsCliente: { 'abcdefgh-1': 1 } };
      fs.writeFileSync(path.join(pasta, 'db.json'), JSON.stringify(antigo));
      const { repo } = criarApp({ pastaDados: pasta, log: false, admin: { senha: ADMIN.senha } });
      const admin = repo.autenticar(ADMIN.email, ADMIN.senha);
      assert.equal(repo.obter(1).donoId, admin.id);
      assert.equal(repo.obterPorIdCliente('abcdefgh-1', admin.id).id, 1);
    } finally {
      fs.rmSync(pasta, { recursive: true, force: true });
    }
  });
});

describe('validarPet', () => {
  const agora = new Date('2026-11-30T12:00:00-03:00');

  it('aceita o pet válido', () => {
    assert.deepEqual(validarPet(PET_VALIDO, agora).erros, {});
  });

  it('rejeita data no futuro e antes de 2000', () => {
    assert.ok(validarPet({ ...PET_VALIDO, dataResgate: '2026-12-01' }, agora).erros.dataResgate);
    assert.ok(validarPet({ ...PET_VALIDO, dataResgate: '1999-12-31' }, agora).erros.dataResgate);
    assert.equal(validarPet({ ...PET_VALIDO, dataResgate: '2026-11-30' }, agora).erros.dataResgate, undefined);
  });

  it('celular com 11 dígitos precisa começar com 9 depois do DDD', () => {
    assert.ok(validarPet({ ...PET_VALIDO, telefone: '51899991234' }, agora).erros.telefone);
    assert.equal(validarPet({ ...PET_VALIDO, telefone: '5133331234' }, agora).erros.telefone, undefined);
  });
});

describe('validarNovaConta', () => {
  it('senha: pelo menos 8 caracteres, com letras e números', () => {
    const base = { ...CLIENTE };
    assert.ok(validarNovaConta({ ...base, senha: 'abc1234' }).erros.senha);
    assert.ok(validarNovaConta({ ...base, senha: 'somenteletras' }).erros.senha);
    assert.ok(validarNovaConta({ ...base, senha: '12345678' }).erros.senha);
    assert.equal(validarNovaConta({ ...base, senha: 'abcd1234' }).erros.senha, undefined);
  });
});
