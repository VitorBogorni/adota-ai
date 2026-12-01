// Rotas da API REST do Adota Aí.
//
//   GET    /health          servidor no ar? (o app usa em "Testar conexão")
//   GET    /pets            lista, com filtros ?busca= &status= &especie=
//   GET    /pets/:id        um pet
//   POST   /pets            cadastra (201); repetido com o mesmo idCliente devolve o existente (200)
//   PUT    /pets/:id        troca o cadastro inteiro
//   PATCH  /pets/:id        muda só o status (disponivel/adotado)
//   DELETE /pets/:id        exclui (204)
//   GET    /fotos/:arquivo  fotos enviadas pela câmera

import cors from 'cors';
import express from 'express';

import { ErroFoto, criarRepositorio } from './repositorio.js';
import { ESPECIES, STATUS, validarIdCliente, validarPet, validarStatus } from './validacao.js';

export function criarApp({ pastaDados, atrasoMs = 0, log = true } = {}) {
  const repo = criarRepositorio(pastaDados);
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
    app.use('/pets', (_req, _res, next) => setTimeout(next, atrasoMs));
  }

  app.use('/fotos', express.static(repo.pastaFotos, { maxAge: '1d' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, servico: 'adota-ai-api', pets: repo.total(), horario: new Date().toISOString() });
  });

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

  function erroValidacao(res, erros) {
    res.status(400).json({ mensagem: 'Alguns campos estão inválidos.', erros });
  }

  app.get('/pets', (req, res) => {
    const { busca = '', status = '', especie = '' } = req.query;
    if (status && !STATUS.includes(status)) return erroValidacao(res, { status: 'Filtro de status inválido.' });
    if (especie && !ESPECIES.includes(especie)) return erroValidacao(res, { especie: 'Filtro de espécie inválido.' });
    res.json(repo.listar({ busca: String(busca), status, especie }));
  });

  app.get('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    const pet = repo.obter(id);
    if (!pet) return naoEncontrado(res);
    res.json(pet);
  });

  app.post('/pets', (req, res) => {
    const { erros, dados } = validarPet(req.body);
    const id = validarIdCliente(req.body?.idCliente);
    Object.assign(erros, id.erros);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    // Reenvio do mesmo cadastro (o 1º chegou, a resposta se perdeu): não duplica.
    const existente = id.idCliente ? repo.obterPorIdCliente(id.idCliente) : null;
    if (existente) return res.status(200).location(`/pets/${existente.id}`).json(existente);
    const pet = repo.criar(dados, req.body.foto, id.idCliente);
    res.status(201).location(`/pets/${pet.id}`).json(pet);
  });

  app.put('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.obter(id)) return naoEncontrado(res);
    const { erros, dados } = validarPet(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    const pet = repo.substituir(id, dados, { foto: req.body.foto, removerFoto: req.body.removerFoto === true });
    res.json(pet);
  });

  app.patch('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.obter(id)) return naoEncontrado(res);
    const { erros, status } = validarStatus(req.body);
    if (Object.keys(erros).length) return erroValidacao(res, erros);
    res.json(repo.alterarStatus(id, status));
  });

  app.delete('/pets/:id', (req, res) => {
    const id = idDaRota(req, res);
    if (id === null) return;
    if (!repo.excluir(id)) return naoEncontrado(res);
    res.status(204).end();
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
