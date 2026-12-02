// Rotas da API REST do Adota Aí.
//
// Públicas:
//   GET    /health          servidor no ar?
//   POST   /auth/cadastro   cliente cria a conta (201) e já recebe o token
//   POST   /auth/entrar     login: { email, senha } → { token, usuario }
//   GET    /fotos/:arquivo  fotos dos pets
//   GET    /adocao          catálogo: pets disponíveis de todas as contas, sem telefone; ?busca= &especie=
//   GET    /adocao/:id      um pet do catálogo; com login, diz se é seu (meu) e traz o seu pedido
// Com login (cabeçalho Authorization: Bearer <token>):
//   POST   /adocao/:id/interesse  "Quero adotar" (201); repetido devolve o mesmo pedido (200).
//                                 A resposta traz o contato de quem cuida do pet.
//   GET    /pets/:id/interesses   quem pediu para adotar (só o dono e o administrador)
//   GET    /auth/eu         conta do token
//   POST   /auth/sair       encerra a sessão (204)
//   PUT    /auth/senha      troca a senha (204)
//   GET    /pets            lista (cliente: só os dele; admin: todos), filtros ?busca= &status= &especie=
//   GET    /pets/:id        um pet
//   POST   /pets            cadastra (201); repetido com o mesmo idCliente devolve o existente (200)
//   PUT    /pets/:id        troca o cadastro inteiro
//   PATCH  /pets/:id        muda só o status (disponivel/adotado)
//   DELETE /pets/:id        exclui (204)
// Só administrador:
//   GET    /contas          contas cadastradas e quantos pets cada uma tem
//
// Pet de outra conta responde 404 (e não 403): o cliente nem fica sabendo que ele existe.

import cors from 'cors';
import express from 'express';

import { ErroFoto, criarRepositorio } from './repositorio.js';
import { criarFreioDeLogin } from './seguranca.js';
import {
  ESPECIES,
  STATUS,
  validarEntrada,
  validarIdCliente,
  validarNovaConta,
  validarPet,
  validarStatus,
  validarTrocaSenha,
} from './validacao.js';

export function criarApp({ pastaDados, atrasoMs = 0, log = true, admin = {} } = {}) {
  const repo = criarRepositorio(pastaDados, admin);
  const freio = criarFreioDeLogin();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '8mb' }));

  if (log) {
    app.use((req, res, next) => {
      const inicio = Date.now();
      res.on('finish', () => {
        if (req.path.startsWith('/fotos/')) return;
        console.log(`${new Date().toLocaleTimeString('pt-BR')}  ${req.method.padEnd(6)} ${req.originalUrl}  →  ${res.statusCode}  (${Date.now() - inicio} ms)`);
      });
      next();
    });
  }

  // Atraso artificial para o indicador de carregamento aparecer na apresentação.
  if (atrasoMs > 0) {
    app.use(['/pets', '/auth', '/contas', '/adocao'], (_req, _res, next) => setTimeout(next, atrasoMs));
  }

  app.use('/fotos', express.static(repo.pastaFotos, { maxAge: '1d' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, servico: 'adota-ai-api', horario: new Date().toISOString() });
  });

  function erroValidacao(res, erros, mensagem = 'Alguns campos estão inválidos.') {
    res.status(400).json({ mensagem, erros });
  }

  // ---------- login ----------

  function tokenDo(req) {
    const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '');
    return m ? m[1] : null;
  }

  /** Exige login. Deixa em req.conta a conta do token. */
  function exigirLogin(req, res, next) {
    const conta = repo.contaDaSessao(tokenDo(req));
    if (!conta) return res.status(401).json({ mensagem: 'Sua sessão terminou. Entre de novo.' });
    req.conta = conta;
    req.token = tokenDo(req);
    next();
  }

  function exigirAdmin(req, res, next) {
    if (req.conta.papel !== 'admin') return res.status(403).json({ mensagem: 'Só o administrador pode ver isto.' });
    next();
  }

  /** null = vê tudo (administrador); senão, o id da conta. */
  function donoVisivel(req) {
    return req.conta.papel === 'admin' ? null : req.conta.id;
  }

  app.post('/auth/cadastro', (req, res) => {
    const { erros, dados } = validarNovaConta(req.body);
    if (!erros.email && repo.emailEmUso(dados.email)) erros.email = 'Já existe uma conta com este e-mail.';
    if (Object.keys(erros).length) {
      const status = erros.email === 'Já existe uma conta com este e-mail.' && Object.keys(erros).length === 1 ? 409 : 400;
      return res.status(status).json({ mensagem: 'Não foi possível criar a conta.', erros });
    }
    const usuario = repo.criarConta(dados);
    if (!usuario) return res.status(409).json({ mensagem: 'Não foi possível criar a conta.', erros: { email: 'Já existe uma conta com este e-mail.' } });
    res.status(201).json({ token: repo.criarSessao(usuario.id), usuario });
  });

  app.post('/auth/entrar', (req, res) => {
    const { erros, email, senha } = validarEntrada(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    // Atrás do túnel da Cloudflare todo pedido chega de 127.0.0.1; o IP de quem acessa
    // vem no cabeçalho CF-Connecting-IP. O freio por e-mail vale de qualquer jeito.
    const chaves = [`email:${email}`, `ip:${req.get('cf-connecting-ip') ?? req.ip}`];
    const espera = freio.espera(chaves);
    if (espera > 0) {
      const minutos = Math.ceil(espera / 60_000);
      return res
        .status(429)
        .set('Retry-After', String(Math.ceil(espera / 1000)))
        .json({ mensagem: `Muitas tentativas erradas. Tente de novo em ${minutos} minuto${minutos > 1 ? 's' : ''}.` });
    }
    const usuario = repo.autenticar(email, senha);
    if (!usuario) {
      freio.falhou(chaves);
      return res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
    }
    freio.acertou(chaves);
    res.json({ token: repo.criarSessao(usuario.id), usuario });
  });

  app.get('/auth/eu', exigirLogin, (req, res) => {
    res.json(req.conta);
  });

  app.post('/auth/sair', exigirLogin, (req, res) => {
    repo.encerrarSessao(req.token);
    res.status(204).end();
  });

  app.put('/auth/senha', exigirLogin, (req, res) => {
    const { erros, senhaAtual, novaSenha } = validarTrocaSenha(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    if (!repo.trocarSenha(req.conta.id, senhaAtual, novaSenha, req.token)) {
      return erroValidacao(res, { senhaAtual: 'Senha atual incorreta.' }, 'Senha atual incorreta.');
    }
    res.status(204).end();
  });

  app.get('/contas', exigirLogin, exigirAdmin, (_req, res) => {
    res.json(repo.listarContas());
  });

  // ---------- pets ----------

  app.use('/pets', exigirLogin);

  function idDaRota(req, res) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ mensagem: 'Id inválido.' });
      return null;
    }
    return id;
  }

  function naoEncontrado(res) {
    res.status(404).json({ mensagem: 'Pet não encontrado. Ele pode ter sido excluído.' });
  }

  app.get('/pets', (req, res) => {
    const { busca = '', status = '', especie = '' } = req.query;
    if (status && !STATUS.includes(status)) return erroValidacao(res, { status: 'Filtro de status inválido.' });
    if (especie && !ESPECIES.includes(especie)) return erroValidacao(res, { especie: 'Filtro de espécie inválido.' });
    res.json(repo.listar({ busca: String(busca), status, especie, donoId: donoVisivel(req) }));
  });

  app.get('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    const pet = repo.obter(id, donoVisivel(req));
    if (!pet) return naoEncontrado(res);
    res.json(pet);
  });

  app.post('/pets', (req, res) => {
    const { erros, dados } = validarPet(req.body);
    const id = validarIdCliente(req.body?.idCliente);
    Object.assign(erros, id.erros);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    // Reenvio do mesmo cadastro (o 1º chegou, a resposta se perdeu): não duplica.
    const existente = id.idCliente ? repo.obterPorIdCliente(id.idCliente, req.conta.id) : null;
    if (existente) return res.status(200).location(`/pets/${existente.id}`).json(existente);
    const pet = repo.criar(dados, req.body.foto, id.idCliente, req.conta.id);
    res.status(201).location(`/pets/${pet.id}`).json(pet);
  });

  app.put('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.obter(id, donoVisivel(req))) return naoEncontrado(res);
    const { erros, dados } = validarPet(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    const pet = repo.substituir(id, dados, {
      foto: req.body.foto,
      removerFoto: req.body.removerFoto === true,
      donoId: donoVisivel(req),
    });
    res.json(pet);
  });

  app.patch('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.obter(id, donoVisivel(req))) return naoEncontrado(res);
    const { erros, status } = validarStatus(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    res.json(repo.alterarStatus(id, status, donoVisivel(req)));
  });

  app.delete('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.excluir(id, donoVisivel(req))) return naoEncontrado(res);
    res.status(204).end();
  });

  app.get('/pets/:id/interesses', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    const lista = repo.listarInteresses(id, donoVisivel(req));
    if (!lista) return naoEncontrado(res);
    res.json(lista);
  });

  // ---------- adoção: o catálogo é aberto; pedir para adotar exige login ----------

  function foraDoCatalogo(res) {
    res.status(404).json({ mensagem: 'Este pet não está mais disponível para adoção.' });
  }

  app.get('/adocao', (req, res) => {
    const { busca = '', especie = '' } = req.query;
    if (especie && !ESPECIES.includes(especie)) return erroValidacao(res, { especie: 'Filtro de espécie inválido.' });
    res.json(repo.listarParaAdocao({ busca: String(busca), especie }));
  });

  app.get('/adocao/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    // Login opcional: sem token (ou com token vencido) a pessoa vê o pet do mesmo jeito.
    const conta = repo.contaDaSessao(tokenDo(req));
    const pet = repo.obterParaAdocao(id, conta?.id ?? null);
    if (!pet) return foraDoCatalogo(res);
    res.json(pet);
  });

  app.post('/adocao/:id/interesse', exigirLogin, (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    const r = repo.registrarInteresse(id, req.conta.id);
    if (r.erro === 'nao-encontrado') return foraDoCatalogo(res);
    if (r.erro === 'proprio') return res.status(409).json({ mensagem: 'Este pet foi cadastrado por você.' });
    res.status(r.novo ? 201 : 200).json(r.pedido);
  });

  app.use((req, res) => {
    res.status(404).json({ mensagem: `Rota não existe: ${req.method} ${req.path}` });
  });

  // Erros que escapam das rotas: JSON quebrado, corpo grande demais, foto inválida.
  // eslint-disable-next-line no-unused-vars
  app.use((erro, _req, res, _next) => {
    if (erro instanceof ErroFoto) return erroValidacao(res, { foto: erro.message });
    if (erro?.type === 'entity.too.large') return res.status(413).json({ mensagem: 'Foto grande demais (máximo 5 MB).' });
    if (erro?.type === 'entity.parse.failed') return res.status(400).json({ mensagem: 'JSON inválido no corpo da requisição.' });
    console.error(erro);
    res.status(500).json({ mensagem: 'Erro interno no servidor.' });
  });

  return { app, repo };
}
