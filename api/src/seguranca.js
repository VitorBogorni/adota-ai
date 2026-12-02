// Senhas e sessões, só com o módulo crypto do Node (sem dependência nova).
//  - senha: guardada como scrypt(senha, sal aleatório); nunca em texto.
//  - sessão: token aleatório entregue ao app; no arquivo fica só o SHA-256 dele,
//    então quem ler o db.json não consegue entrar com os tokens de lá.

import crypto from 'node:crypto';

const TAMANHO_CHAVE = 64;

export function gerarHashSenha(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, sal, TAMANHO_CHAVE).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

export function conferirSenha(senha, guardado) {
  const [tipo, sal, hash] = String(guardado ?? '').split('$');
  if (tipo !== 'scrypt' || !sal || !hash) return false;
  const esperado = Buffer.from(hash, 'hex');
  const calculado = crypto.scryptSync(senha, sal, esperado.length);
  return crypto.timingSafeEqual(esperado, calculado);
}

export function gerarToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/** Senha aleatória legível (sem 0/O/1/l) para o primeiro acesso do administrador. */
export function gerarSenhaInicial(tamanho = 12) {
  const letras = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(tamanho);
  return Array.from(bytes, (b) => letras[b % letras.length]).join('');
}

/**
 * Freio de tentativas de login: depois de LIMITE erros seguidos para o mesmo e-mail
 * (ou o mesmo IP) dentro da janela, recusa por BLOQUEIO_MS. Fica só na memória.
 */
export function criarFreioDeLogin({ limite = 5, janelaMs = 15 * 60_000, bloqueioMs = 5 * 60_000 } = {}) {
  const registros = new Map(); // chave → { falhas, primeira, bloqueadoAte }

  function situacao(chave, agora) {
    const r = registros.get(chave);
    if (!r) return null;
    if (r.bloqueadoAte && r.bloqueadoAte <= agora) {
      registros.delete(chave);
      return null;
    }
    if (!r.bloqueadoAte && agora - r.primeira > janelaMs) {
      registros.delete(chave);
      return null;
    }
    return r;
  }

  return {
    /** Milissegundos que ainda faltam de bloqueio (0 = pode tentar). */
    espera(chaves, agora = Date.now()) {
      return Math.max(0, ...chaves.map((c) => (situacao(c, agora)?.bloqueadoAte ?? agora) - agora));
    },
    falhou(chaves, agora = Date.now()) {
      for (const chave of chaves) {
        const r = situacao(chave, agora) ?? { falhas: 0, primeira: agora, bloqueadoAte: 0 };
        r.falhas += 1;
        if (r.falhas >= limite) r.bloqueadoAte = agora + bloqueioMs;
        registros.set(chave, r);
      }
    },
    acertou(chaves) {
      for (const chave of chaves) registros.delete(chave);
    },
  };
}
