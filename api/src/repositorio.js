// Guarda os pets num arquivo JSON e as fotos numa pasta.
// O enunciado não exige banco de dados; um arquivo basta para a demonstração
// e sobrevive a reinícios do servidor (importante na hora de simular a falha).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_SEED = path.join(RAIZ_API, 'seed');

const TIPOS_FOTO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const FOTO_MAX_BYTES = 5 * 1024 * 1024;

export class ErroFoto extends Error {}

function semAcento(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function criarRepositorio(pastaDados = path.join(RAIZ_API, 'dados')) {
  const arquivoDb = path.join(pastaDados, 'db.json');
  const pastaFotos = path.join(pastaDados, 'fotos');
  // idsCliente: idCliente do app → id do pet (evita duplicar um POST reenviado).
  let estado = { proximoId: 1, pets: [], idsCliente: {} };

  function gravar() {
    const temp = `${arquivoDb}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(estado, null, 2));
    fs.renameSync(temp, arquivoDb);
  }

  /** Volta aos pets de exemplo (seed). Útil antes da apresentação. */
  function resetar() {
    fs.rmSync(pastaDados, { recursive: true, force: true });
    fs.mkdirSync(pastaFotos, { recursive: true });
    for (const arquivo of fs.readdirSync(path.join(PASTA_SEED, 'fotos'))) {
      fs.copyFileSync(path.join(PASTA_SEED, 'fotos', arquivo), path.join(pastaFotos, arquivo));
    }
    const seed = JSON.parse(fs.readFileSync(path.join(PASTA_SEED, 'pets.json'), 'utf8'));
    const agora = Date.now();
    const pets = seed.map((p, i) => {
      const quando = new Date(agora - (seed.length - i) * 86_400_000).toISOString();
      return {
        ...p,
        id: i + 1,
        criadoEm: quando,
        atualizadoEm: quando,
        adotadoEm: p.status === 'adotado' ? quando : null,
      };
    });
    estado = { proximoId: pets.length + 1, pets, idsCliente: {} };
    gravar();
  }

  function carregar() {
    if (!fs.existsSync(arquivoDb)) {
      resetar();
      return;
    }
    estado = { idsCliente: {}, ...JSON.parse(fs.readFileSync(arquivoDb, 'utf8')) };
    fs.mkdirSync(pastaFotos, { recursive: true });
  }

  function apagarFoto(fotoUrl) {
    if (!fotoUrl) return;
    const arquivo = path.join(pastaFotos, path.basename(fotoUrl));
    fs.rmSync(arquivo, { force: true });
  }

  /** Recebe "data:image/jpeg;base64,..." e devolve a URL pública (/fotos/...). */
  function salvarFoto(id, dataUrl) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? '');
    if (!m) throw new ErroFoto('Foto em formato inválido. Envie JPEG, PNG ou WebP.');
    const bytes = Buffer.from(m[2], 'base64');
    if (bytes.length > FOTO_MAX_BYTES) throw new ErroFoto('Foto maior que 5 MB.');
    const nome = `pet-${id}-${Date.now()}.${TIPOS_FOTO[m[1]]}`;
    fs.writeFileSync(path.join(pastaFotos, nome), bytes);
    return `/fotos/${nome}`;
  }

  function listar({ busca = '', status = '', especie = '' } = {}) {
    const termo = semAcento(String(busca).trim());
    return estado.pets
      .filter((p) => !status || p.status === status)
      .filter((p) => !especie || p.especie === especie)
      .filter((p) => !termo || semAcento(`${p.nome} ${p.raca}`).includes(termo))
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }

  function obter(id) {
    return estado.pets.find((p) => p.id === id) ?? null;
  }

  /** Pet criado antes com este idCliente (null se não houver ou se já foi excluído). */
  function obterPorIdCliente(idCliente) {
    const id = estado.idsCliente[idCliente];
    return id ? obter(id) : null;
  }

  function criar(dados, foto, idCliente = null) {
    const id = estado.proximoId;
    const agora = new Date().toISOString();
    const pet = {
      id,
      ...dados,
      status: 'disponivel',
      fotoUrl: foto ? salvarFoto(id, foto) : null,
      criadoEm: agora,
      atualizadoEm: agora,
      adotadoEm: null,
    };
    estado.proximoId += 1;
    estado.pets.push(pet);
    if (idCliente) estado.idsCliente[idCliente] = id;
    gravar();
    return pet;
  }

  /** PUT: troca todos os campos do cadastro (o status muda só pelo PATCH). */
  function substituir(id, dados, { foto, removerFoto } = {}) {
    const atual = obter(id);
    if (!atual) return null;
    let fotoUrl = atual.fotoUrl;
    if (foto) {
      fotoUrl = salvarFoto(id, foto);
      apagarFoto(atual.fotoUrl);
    } else if (removerFoto) {
      apagarFoto(atual.fotoUrl);
      fotoUrl = null;
    }
    Object.assign(atual, dados, { fotoUrl, atualizadoEm: new Date().toISOString() });
    gravar();
    return atual;
  }

  /** PATCH: muda só o status. */
  function alterarStatus(id, status) {
    const atual = obter(id);
    if (!atual) return null;
    const agora = new Date().toISOString();
    atual.status = status;
    atual.adotadoEm = status === 'adotado' ? agora : null;
    atual.atualizadoEm = agora;
    gravar();
    return atual;
  }

  function excluir(id) {
    const atual = obter(id);
    if (!atual) return false;
    estado.pets = estado.pets.filter((p) => p.id !== id);
    apagarFoto(atual.fotoUrl);
    gravar();
    return true;
  }

  carregar();

  return { pastaFotos, resetar, listar, obter, obterPorIdCliente, criar, substituir, alterarStatus, excluir, total: () => estado.pets.length };
}
