// Guarda contas, sessões e pets num arquivo JSON, e as fotos numa pasta.
// O enunciado não exige banco de dados; um arquivo basta para a demonstração
// e sobrevive a reinícios do servidor (importante na hora de simular a falha).
//
// Cada pet tem um dono (donoId). Cliente vê e mexe só nos dele; o administrador vê todos.
// O catálogo de adoção é aberto: qualquer um vê os pets disponíveis, sem o telefone.
// Quem quer adotar entra na conta e faz o pedido (interesse); só então recebe o contato,
// e o dono do pet vê quem pediu.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { conferirSenha, gerarHashSenha, gerarSenhaInicial, gerarToken, hashToken } from './seguranca.js';

const RAIZ_API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_SEED = path.join(RAIZ_API, 'seed');

const TIPOS_FOTO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const FOTO_MAX_BYTES = 5 * 1024 * 1024;
const SESSAO_DIAS = 30;

export const EMAIL_ADMIN_PADRAO = 'admin@adotaai.com.br';

// Hash de mentira, do mesmo custo de um de verdade: e-mail sem conta demora o mesmo que senha errada.
const HASH_FALSO = gerarHashSenha('conta-que-nao-existe');

export class ErroFoto extends Error {}

function semAcento(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** O que a API mostra de uma conta (nunca a senha). */
function contaPublica(u) {
  return { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, papel: u.papel, criadoEm: u.criadoEm };
}

/**
 * @param pastaDados pasta do db.json e das fotos
 * @param admin.email / admin.senha conta de administrador criada no primeiro uso. Sem senha,
 *   o repositório sorteia uma e grava em <pastaDados>/acesso-admin.txt (fora do git).
 */
export function criarRepositorio(pastaDados = path.join(RAIZ_API, 'dados'), admin = {}) {
  const arquivoDb = path.join(pastaDados, 'db.json');
  const pastaFotos = path.join(pastaDados, 'fotos');
  const arquivoAcessoAdmin = path.join(pastaDados, 'acesso-admin.txt');
  const emailAdmin = (admin.email ?? EMAIL_ADMIN_PADRAO).trim().toLowerCase();

  // idsCliente: "<donoId>:<idCliente do app>" → id do pet (evita duplicar um POST reenviado).
  // sessoes: SHA-256 do token → { usuarioId, expiraEm }.
  // interesses: pedidos de adoção { petId, contaId, criadoEm }, um por conta e pet.
  let estado = vazio();
  /** Preenchido quando este processo criou o administrador (para o server.js avisar). */
  let adminCriado = null;

  function vazio() {
    return { proximoId: 1, pets: [], idsCliente: {}, proximoUsuarioId: 1, usuarios: [], sessoes: {}, interesses: [] };
  }

  function gravar() {
    const temp = `${arquivoDb}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(estado, null, 2));
    fs.renameSync(temp, arquivoDb);
  }

  // ---------- contas ----------

  function novoUsuario({ nome, email, telefone, senha }, papel) {
    const usuario = {
      id: estado.proximoUsuarioId,
      nome,
      email: email.trim().toLowerCase(),
      telefone,
      papel,
      senhaHash: gerarHashSenha(senha),
      criadoEm: new Date().toISOString(),
    };
    estado.proximoUsuarioId += 1;
    estado.usuarios.push(usuario);
    return usuario;
  }

  /** Cria o administrador se ainda não existir nenhum. Devolve o id dele. */
  function garantirAdmin() {
    const existente = estado.usuarios.find((u) => u.papel === 'admin');
    if (existente) return existente.id;
    const senha = admin.senha || gerarSenhaInicial();
    const usuario = novoUsuario(
      { nome: 'Administrador Adota Aí', email: emailAdmin, telefone: '51999990000', senha },
      'admin',
    );
    adminCriado = { email: usuario.email, arquivo: null };
    if (!admin.senha) {
      fs.mkdirSync(pastaDados, { recursive: true });
      fs.writeFileSync(
        arquivoAcessoAdmin,
        `Acesso do administrador do Adota Aí (troque a senha na aba Conta).\nE-mail: ${usuario.email}\nSenha: ${senha}\n`,
      );
      adminCriado.arquivo = arquivoAcessoAdmin;
    }
    return usuario.id;
  }

  function obterConta(id) {
    const u = estado.usuarios.find((x) => x.id === id);
    return u ? contaPublica(u) : null;
  }

  function emailEmUso(email) {
    return estado.usuarios.some((u) => u.email === email.trim().toLowerCase());
  }

  /** Cadastro feito pelo próprio cliente no app. null se o e-mail já tem conta. */
  function criarConta(dados) {
    if (emailEmUso(dados.email)) return null;
    const usuario = novoUsuario(dados, 'cliente');
    gravar();
    return contaPublica(usuario);
  }

  /** Confere e-mail e senha. Devolve a conta ou null. */
  function autenticar(email, senha) {
    const u = estado.usuarios.find((x) => x.email === email.trim().toLowerCase());
    // Sem conta, compara mesmo assim com um hash qualquer: o tempo de resposta não
    // revela se o e-mail existe.
    const ok = conferirSenha(senha, u?.senhaHash ?? HASH_FALSO) && Boolean(u);
    return ok ? contaPublica(u) : null;
  }

  function limparSessoesVencidas(agora = Date.now()) {
    for (const [chave, s] of Object.entries(estado.sessoes)) {
      if (Date.parse(s.expiraEm) <= agora) delete estado.sessoes[chave];
    }
  }

  function criarSessao(usuarioId) {
    limparSessoesVencidas();
    const token = gerarToken();
    estado.sessoes[hashToken(token)] = {
      usuarioId,
      criadaEm: new Date().toISOString(),
      expiraEm: new Date(Date.now() + SESSAO_DIAS * 86_400_000).toISOString(),
    };
    gravar();
    return token;
  }

  /** Conta dona do token, ou null (token inválido, vencido ou de conta apagada). */
  function contaDaSessao(token) {
    if (!token) return null;
    const s = estado.sessoes[hashToken(token)];
    if (!s) return null;
    if (Date.parse(s.expiraEm) <= Date.now()) {
      delete estado.sessoes[hashToken(token)];
      gravar();
      return null;
    }
    return obterConta(s.usuarioId);
  }

  function encerrarSessao(token) {
    delete estado.sessoes[hashToken(token)];
    gravar();
  }

  /** Troca a senha e derruba as outras sessões da conta (a atual continua). */
  function trocarSenha(usuarioId, senhaAtual, novaSenha, tokenAtual) {
    const u = estado.usuarios.find((x) => x.id === usuarioId);
    if (!u || !conferirSenha(senhaAtual, u.senhaHash)) return false;
    u.senhaHash = gerarHashSenha(novaSenha);
    const manter = hashToken(tokenAtual);
    for (const [chave, s] of Object.entries(estado.sessoes)) {
      if (s.usuarioId === usuarioId && chave !== manter) delete estado.sessoes[chave];
    }
    gravar();
    return true;
  }

  /** Para o administrador: as contas e quantos pets cada uma tem. */
  function listarContas() {
    return estado.usuarios
      .map((u) => ({
        ...contaPublica(u),
        pets: estado.pets.filter((p) => p.donoId === u.id).length,
        adotados: estado.pets.filter((p) => p.donoId === u.id && p.status === 'adotado').length,
      }))
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }

  // ---------- pets ----------

  /** Pet como a API devolve ao dono: com o nome de quem cadastrou e quantos pediram para adotar. */
  function comDono(pet) {
    if (!pet) return null;
    const dono = estado.usuarios.find((u) => u.id === pet.donoId);
    const interessados = estado.interesses.filter((i) => i.petId === pet.id).length;
    return { ...pet, donoNome: dono?.nome ?? null, interessados };
  }

  /** Pet como o catálogo aberto mostra: sem telefone e sem o id da conta dona. */
  function petPublico(pet) {
    const { id, nome, especie, sexo, porte, idadeAnos, raca, dataResgate, descricao, vacinado, castrado, fotoUrl, criadoEm } =
      pet;
    const dono = estado.usuarios.find((u) => u.id === pet.donoId);
    return {
      id,
      nome,
      especie,
      sexo,
      porte,
      idadeAnos,
      raca,
      dataResgate,
      descricao,
      vacinado,
      castrado,
      fotoUrl,
      criadoEm,
      donoNome: dono?.nome ?? null,
    };
  }

  /** Volta aos pets de exemplo (seed), de dono o administrador. Apaga as contas de clientes. */
  function resetar() {
    fs.rmSync(pastaDados, { recursive: true, force: true });
    fs.mkdirSync(pastaFotos, { recursive: true });
    for (const arquivo of fs.readdirSync(path.join(PASTA_SEED, 'fotos'))) {
      fs.copyFileSync(path.join(PASTA_SEED, 'fotos', arquivo), path.join(pastaFotos, arquivo));
    }
    estado = vazio();
    const idAdmin = garantirAdmin();
    const seed = JSON.parse(fs.readFileSync(path.join(PASTA_SEED, 'pets.json'), 'utf8'));
    const agora = Date.now();
    estado.pets = seed.map((p, i) => {
      const quando = new Date(agora - (seed.length - i) * 86_400_000).toISOString();
      return {
        ...p,
        id: i + 1,
        donoId: idAdmin,
        criadoEm: quando,
        atualizadoEm: quando,
        adotadoEm: p.status === 'adotado' ? quando : null,
      };
    });
    estado.proximoId = estado.pets.length + 1;
    gravar();
  }

  function carregar() {
    if (!fs.existsSync(arquivoDb)) {
      resetar();
      return;
    }
    estado = { ...vazio(), ...JSON.parse(fs.readFileSync(arquivoDb, 'utf8')) };
    fs.mkdirSync(pastaFotos, { recursive: true });
    // Banco de antes das contas: os pets que já existiam passam a ser do administrador.
    const idAdmin = garantirAdmin();
    let migrou = adminCriado !== null;
    for (const pet of estado.pets) {
      if (pet.donoId === undefined) {
        pet.donoId = idAdmin;
        migrou = true;
      }
    }
    for (const [chave, id] of Object.entries(estado.idsCliente)) {
      if (!chave.includes(':')) {
        const dono = estado.pets.find((p) => p.id === id)?.donoId ?? idAdmin;
        estado.idsCliente[`${dono}:${chave}`] = id;
        delete estado.idsCliente[chave];
        migrou = true;
      }
    }
    if (migrou) gravar();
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

  /** donoId null = todos os pets (administrador). */
  function listar({ busca = '', status = '', especie = '', donoId = null } = {}) {
    const termo = semAcento(String(busca).trim());
    return estado.pets
      .filter((p) => donoId === null || p.donoId === donoId)
      .filter((p) => !status || p.status === status)
      .filter((p) => !especie || p.especie === especie)
      .filter((p) => !termo || semAcento(`${p.nome} ${p.raca}`).includes(termo))
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .map(comDono);
  }

  /** O pet, se existir e a conta puder vê-lo (donoId null = administrador). */
  function obterInterno(id, donoId = null) {
    const pet = estado.pets.find((p) => p.id === id) ?? null;
    if (!pet || (donoId !== null && pet.donoId !== donoId)) return null;
    return pet;
  }

  function obter(id, donoId = null) {
    return comDono(obterInterno(id, donoId));
  }

  /** Pet criado antes com este idCliente pela mesma conta (null se não houver ou se já foi excluído). */
  function obterPorIdCliente(idCliente, donoId) {
    const id = estado.idsCliente[`${donoId}:${idCliente}`];
    return id ? obter(id, donoId) : null;
  }

  function criar(dados, foto, idCliente, donoId) {
    const id = estado.proximoId;
    const agora = new Date().toISOString();
    const pet = {
      id,
      ...dados,
      donoId,
      status: 'disponivel',
      fotoUrl: foto ? salvarFoto(id, foto) : null,
      criadoEm: agora,
      atualizadoEm: agora,
      adotadoEm: null,
    };
    estado.proximoId += 1;
    estado.pets.push(pet);
    if (idCliente) estado.idsCliente[`${donoId}:${idCliente}`] = id;
    gravar();
    return comDono(pet);
  }

  /** PUT: troca todos os campos do cadastro (o status muda só pelo PATCH; o dono não muda). */
  function substituir(id, dados, { foto, removerFoto, donoId = null } = {}) {
    const atual = obterInterno(id, donoId);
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
    return comDono(atual);
  }

  /** PATCH: muda só o status. */
  function alterarStatus(id, status, donoId = null) {
    const atual = obterInterno(id, donoId);
    if (!atual) return null;
    const agora = new Date().toISOString();
    atual.status = status;
    atual.adotadoEm = status === 'adotado' ? agora : null;
    atual.atualizadoEm = agora;
    gravar();
    return comDono(atual);
  }

  function excluir(id, donoId = null) {
    const atual = obterInterno(id, donoId);
    if (!atual) return false;
    estado.pets = estado.pets.filter((p) => p.id !== id);
    estado.interesses = estado.interesses.filter((i) => i.petId !== id);
    apagarFoto(atual.fotoUrl);
    gravar();
    return true;
  }

  // ---------- adoção ----------

  /** Catálogo aberto: só os disponíveis, de todas as contas. */
  function listarParaAdocao({ busca = '', especie = '' } = {}) {
    return listar({ busca, especie, status: 'disponivel' }).map((p) => petPublico(estado.pets.find((x) => x.id === p.id)));
  }

  /** O pedido desta conta para este pet, com o contato de quem cuida dele. */
  function pedidoDe(pet, contaId) {
    const interesse = estado.interesses.find((i) => i.petId === pet.id && i.contaId === contaId);
    if (!interesse) return null;
    const dono = estado.usuarios.find((u) => u.id === pet.donoId);
    return { criadoEm: interesse.criadoEm, contato: { nome: dono?.nome ?? 'Responsável', telefone: pet.telefone } };
  }

  function disponivel(id) {
    return estado.pets.find((p) => p.id === id && p.status === 'disponivel') ?? null;
  }

  /**
   * Um pet do catálogo. Com conta (contaId), diz se o pet é dela e se ela já pediu.
   * null se o pet não existe ou já foi adotado.
   */
  function obterParaAdocao(id, contaId = null) {
    const pet = disponivel(id);
    if (!pet) return null;
    return {
      ...petPublico(pet),
      meu: contaId !== null && pet.donoId === contaId,
      pedido: contaId === null ? null : pedidoDe(pet, contaId),
    };
  }

  /**
   * "Quero adotar". Repetir não duplica: devolve o pedido que já existia (novo: false).
   * @returns { pedido, novo } ou { erro: 'nao-encontrado' | 'proprio' }
   */
  function registrarInteresse(petId, contaId) {
    const pet = disponivel(petId);
    if (!pet) return { erro: 'nao-encontrado' };
    if (pet.donoId === contaId) return { erro: 'proprio' };
    const existente = pedidoDe(pet, contaId);
    if (existente) return { pedido: existente, novo: false };
    estado.interesses.push({ petId, contaId, criadoEm: new Date().toISOString() });
    gravar();
    return { pedido: pedidoDe(pet, contaId), novo: true };
  }

  /** Quem pediu para adotar o pet (só o dono ou o administrador). null se a conta não vê o pet. */
  function listarInteresses(petId, donoId = null) {
    if (!obterInterno(petId, donoId)) return null;
    return estado.interesses
      .filter((i) => i.petId === petId)
      .map((i) => {
        const conta = obterConta(i.contaId);
        return { nome: conta?.nome ?? 'Conta removida', email: conta?.email ?? '', telefone: conta?.telefone ?? '', criadoEm: i.criadoEm };
      })
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }

  carregar();

  return {
    pastaFotos,
    resetar,
    listar,
    obter,
    obterPorIdCliente,
    criar,
    substituir,
    alterarStatus,
    excluir,
    total: () => estado.pets.length,
    // adoção
    listarParaAdocao,
    obterParaAdocao,
    registrarInteresse,
    listarInteresses,
    // contas
    emailEmUso,
    criarConta,
    autenticar,
    criarSessao,
    contaDaSessao,
    encerrarSessao,
    trocarSenha,
    listarContas,
    obterConta,
    /** { email, arquivo } se o administrador foi criado agora; null se já existia. */
    adminCriado: () => adminCriado,
  };
}
