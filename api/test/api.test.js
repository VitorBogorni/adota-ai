// Testes da API com o test runner nativo do Node (npm test).
// Cada teste sobe a API numa porta livre, com uma pasta de dados temporária.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { criarApp } from '../src/app.js';
import { validarPet } from '../src/validacao.js';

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

// 1x1 pixel JPEG
const FOTO =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAA/9k=';

describe('API /pets', () => {
  let servidor;
  let base;
  let pasta;

  before(async () => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'adota-ai-'));
    const { app } = criarApp({ pastaDados: pasta, log: false });
    await new Promise((ok) => {
      servidor = app.listen(0, '127.0.0.1', ok);
    });
    base = `http://127.0.0.1:${servidor.address().port}`;
  });

  after(() => {
    servidor.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  });

  const json = (metodo, corpo) => ({
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });

  it('GET /pets devolve os pets de exemplo, mais recentes primeiro', async () => {
    const r = await fetch(`${base}/pets`);
    assert.equal(r.status, 200);
    const pets = await r.json();
    assert.equal(pets.length, 8);
    assert.equal(pets[0].nome, 'Caramelo');
  });

  it('GET /pets filtra por status, espécie e busca sem acento', async () => {
    const adotados = await (await fetch(`${base}/pets?status=adotado`)).json();
    assert.deepEqual(adotados.map((p) => p.nome).sort(), ['Frajola', 'Mel']);
    const gatos = await (await fetch(`${base}/pets?especie=gato&status=disponivel`)).json();
    assert.deepEqual(gatos.map((p) => p.nome).sort(), ['Luna', 'Nina']);
    const busca = await (await fetch(`${base}/pets?busca=pacoca`)).json();
    assert.deepEqual(busca.map((p) => p.nome), ['Paçoca']);
  });

  it('POST cria (201), com foto, e normaliza o telefone', async () => {
    const r = await fetch(`${base}/pets`, json('POST', { ...PET_VALIDO, foto: FOTO }));
    assert.equal(r.status, 201);
    const pet = await r.json();
    assert.equal(pet.status, 'disponivel');
    assert.equal(pet.telefone, '51999991234');
    assert.match(pet.fotoUrl, /^\/fotos\/pet-\d+-\d+\.jpg$/);
    const foto = await fetch(`${base}${pet.fotoUrl}`);
    assert.equal(foto.status, 200);
  });

  it('POST inválido devolve 400 com o erro de cada campo', async () => {
    const r = await fetch(`${base}/pets`, json('POST', { ...PET_VALIDO, nome: 'B', idadeAnos: 40, telefone: '123' }));
    assert.equal(r.status, 400);
    const corpo = await r.json();
    assert.deepEqual(Object.keys(corpo.erros).sort(), ['idadeAnos', 'nome', 'telefone']);
  });

  it('PUT troca o cadastro e PATCH muda só o status', async () => {
    const criado = await (await fetch(`${base}/pets`, json('POST', PET_VALIDO))).json();

    const put = await fetch(`${base}/pets/${criado.id}`, json('PUT', { ...PET_VALIDO, nome: 'Bidu Junior', castrado: true }));
    assert.equal(put.status, 200);
    const editado = await put.json();
    assert.equal(editado.nome, 'Bidu Junior');
    assert.equal(editado.castrado, true);
    assert.equal(editado.status, 'disponivel');

    const patch = await fetch(`${base}/pets/${criado.id}`, json('PATCH', { status: 'adotado' }));
    assert.equal(patch.status, 200);
    const adotado = await patch.json();
    assert.equal(adotado.status, 'adotado');
    assert.ok(adotado.adotadoEm);

    const patchErrado = await fetch(`${base}/pets/${criado.id}`, json('PATCH', { nome: 'X' }));
    assert.equal(patchErrado.status, 400);
  });

  it('DELETE exclui (204) e depois o GET dá 404', async () => {
    const criado = await (await fetch(`${base}/pets`, json('POST', PET_VALIDO))).json();
    const del = await fetch(`${base}/pets/${criado.id}`, { method: 'DELETE' });
    assert.equal(del.status, 204);
    const get = await fetch(`${base}/pets/${criado.id}`);
    assert.equal(get.status, 404);
    const delDeNovo = await fetch(`${base}/pets/${criado.id}`, { method: 'DELETE' });
    assert.equal(delDeNovo.status, 404);
  });

  it('foto em formato inválido vira erro do campo foto', async () => {
    const r = await fetch(`${base}/pets`, json('POST', { ...PET_VALIDO, foto: 'data:text/plain;base64,aGVsbG8=' }));
    assert.equal(r.status, 400);
    assert.ok((await r.json()).erros.foto);
  });

  // Se o 1º envio chegou e só a resposta se perdeu, o reenvio da fila não pode duplicar.
  it('POST repetido com o mesmo idCliente devolve o mesmo pet (200), sem duplicar', async () => {
    const corpo = { ...PET_VALIDO, nome: 'Repetido', idCliente: 'c0ffee00-1234-4abc-8def-0123456789ab' };
    const r1 = await fetch(`${base}/pets`, json('POST', corpo));
    assert.equal(r1.status, 201);
    const p1 = await r1.json();
    const r2 = await fetch(`${base}/pets`, json('POST', corpo));
    assert.equal(r2.status, 200);
    const p2 = await r2.json();
    assert.equal(p2.id, p1.id);
    const lista = await (await fetch(`${base}/pets?busca=Repetido`)).json();
    assert.equal(lista.length, 1);
    assert.equal('idCliente' in p1, false, 'o idCliente é controle interno, não volta no pet');
  });

  it('POST recusa idCliente fora do formato', async () => {
    const r = await fetch(`${base}/pets`, json('POST', { ...PET_VALIDO, idCliente: 'x' }));
    assert.equal(r.status, 400);
    assert.ok((await r.json()).erros.idCliente);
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
