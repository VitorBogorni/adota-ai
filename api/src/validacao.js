// Regras do cadastro de pet no servidor.
// O app valida antes de enviar (src/domain/validacao-pet.ts), mas a API não confia
// no cliente: valida de novo e devolve 400 com o erro de cada campo.

export const ESPECIES = ['cachorro', 'gato', 'outro'];
export const SEXOS = ['macho', 'femea'];
export const PORTES = ['pequeno', 'medio', 'grande'];
export const STATUS = ['disponivel', 'adotado'];

const NOME_VALIDO = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Data de hoje (AAAA-MM-DD) no fuso do Brasil, para "não pode ser no futuro". */
export function hojeNoBrasil(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
}

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function dataValida(iso) {
  if (!DATA_ISO.test(iso)) return false;
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d));
  return data.getUTCFullYear() === a && data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
}

/**
 * Valida o corpo de POST/PUT.
 * @returns {{ erros: Record<string,string>, dados: object }}
 */
export function validarPet(corpo, agora = new Date()) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const erros = {};

  const nome = texto(c.nome).replace(/\s+/g, ' ');
  if (!nome) erros.nome = 'Informe o nome.';
  else if (nome.length < 2 || nome.length > 40) erros.nome = 'Use de 2 a 40 caracteres.';
  else if (!NOME_VALIDO.test(nome)) erros.nome = 'Use só letras, espaço, hífen ou apóstrofo.';

  const especie = texto(c.especie);
  if (!ESPECIES.includes(especie)) erros.especie = 'Escolha a espécie.';

  const sexo = texto(c.sexo);
  if (!SEXOS.includes(sexo)) erros.sexo = 'Escolha o sexo.';

  const porte = texto(c.porte);
  if (!PORTES.includes(porte)) erros.porte = 'Escolha o porte.';

  const idadeAnos = typeof c.idadeAnos === 'number' ? c.idadeAnos : Number.NaN;
  if (!Number.isInteger(idadeAnos)) erros.idadeAnos = 'Informe a idade em anos (número inteiro).';
  else if (idadeAnos < 0 || idadeAnos > 30) erros.idadeAnos = 'A idade deve ficar entre 0 e 30 anos.';

  const raca = texto(c.raca);
  if (raca.length > 40) erros.raca = 'Use no máximo 40 caracteres.';

  const dataResgate = texto(c.dataResgate);
  if (!dataResgate) erros.dataResgate = 'Informe a data do resgate.';
  else if (!dataValida(dataResgate)) erros.dataResgate = 'Data inválida.';
  else if (dataResgate > hojeNoBrasil(agora)) erros.dataResgate = 'A data não pode ser no futuro.';
  else if (dataResgate < '2000-01-01') erros.dataResgate = 'A data deve ser de 2000 em diante.';

  const telefone = texto(c.telefone).replace(/\D/g, '');
  if (!telefone) erros.telefone = 'Informe o telefone para contato.';
  else if (!/^[1-9][1-9]\d{8,9}$/.test(telefone) || (telefone.length === 11 && telefone[2] !== '9')) {
    erros.telefone = 'Telefone inválido. Use DDD + número, ex.: (51) 99999-1234.';
  }

  const descricao = texto(c.descricao);
  if (!descricao) erros.descricao = 'Conte um pouco sobre o pet.';
  else if (descricao.length < 10 || descricao.length > 300) erros.descricao = 'Use de 10 a 300 caracteres.';

  for (const campo of ['vacinado', 'castrado']) {
    if (c[campo] !== undefined && typeof c[campo] !== 'boolean') erros[campo] = 'Valor inválido.';
  }

  return {
    erros,
    dados: {
      nome,
      especie,
      sexo,
      porte,
      idadeAnos,
      raca,
      dataResgate,
      telefone,
      descricao,
      vacinado: c.vacinado === true,
      castrado: c.castrado === true,
    },
  };
}

/** PATCH só muda o status (disponível/adotado). */
export function validarStatus(corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const extras = Object.keys(c).filter((k) => k !== 'status');
  if (extras.length) return { erros: { status: `PATCH só aceita "status" (recebeu: ${extras.join(', ')}).` } };
  if (!STATUS.includes(c.status)) return { erros: { status: 'Status deve ser "disponivel" ou "adotado".' } };
  return { erros: {}, status: c.status };
}

/**
 * idCliente: identificador que o app gera para cada cadastro novo. Se o mesmo POST chegar
 * duas vezes (reenvio da fila depois de uma resposta perdida), a API devolve o pet já criado.
 */
export function validarIdCliente(valor) {
  if (valor === undefined || valor === null) return { erros: {}, idCliente: null };
  if (typeof valor !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(valor)) {
    return { erros: { idCliente: 'idCliente deve ter de 8 a 64 letras, números ou hífens.' } };
  }
  return { erros: {}, idCliente: valor };
}

// ---- Contas (login e cadastro de clientes) ----

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

function validarTelefone(valor) {
  const telefone = texto(valor).replace(/\D/g, '');
  if (!telefone) return { telefone, erro: 'Informe o telefone para contato.' };
  if (!/^[1-9][1-9]\d{8,9}$/.test(telefone) || (telefone.length === 11 && telefone[2] !== '9')) {
    return { telefone, erro: 'Telefone inválido. Use DDD + número, ex.: (51) 99999-1234.' };
  }
  return { telefone, erro: null };
}

function erroSenha(senha) {
  if (typeof senha !== 'string' || !senha) return 'Informe a senha.';
  if (senha.length < SENHA_MIN) return `A senha precisa de pelo menos ${SENHA_MIN} caracteres.`;
  if (senha.length > SENHA_MAX) return `Use no máximo ${SENHA_MAX} caracteres.`;
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.';
  return null;
}

export function normalizarEmail(valor) {
  return texto(valor).toLowerCase();
}

/** POST /auth/cadastro: nome da ONG ou do protetor, e-mail, telefone e senha. */
export function validarNovaConta(corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const erros = {};

  const nome = texto(c.nome).replace(/\s+/g, ' ');
  if (!nome) erros.nome = 'Informe o nome da ONG ou o seu nome.';
  else if (nome.length < 2 || nome.length > 60) erros.nome = 'Use de 2 a 60 caracteres.';

  const email = normalizarEmail(c.email);
  if (!email) erros.email = 'Informe o e-mail.';
  else if (email.length > 120 || !EMAIL_VALIDO.test(email)) erros.email = 'E-mail inválido. Exemplo: ong@exemplo.com.br';

  const tel = validarTelefone(c.telefone);
  if (tel.erro) erros.telefone = tel.erro;

  const senha = erroSenha(c.senha);
  if (senha) erros.senha = senha;

  return { erros, dados: { nome, email, telefone: tel.telefone, senha: c.senha } };
}

/** POST /auth/entrar: só confere se veio algo; quem diz se está certo é a senha guardada. */
export function validarEntrada(corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const erros = {};
  const email = normalizarEmail(c.email);
  if (!email) erros.email = 'Informe o e-mail.';
  if (typeof c.senha !== 'string' || !c.senha) erros.senha = 'Informe a senha.';
  return { erros, email, senha: typeof c.senha === 'string' ? c.senha : '' };
}

/** PUT /auth/senha */
export function validarTrocaSenha(corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const erros = {};
  if (typeof c.senhaAtual !== 'string' || !c.senhaAtual) erros.senhaAtual = 'Informe a senha atual.';
  const nova = erroSenha(c.novaSenha);
  if (nova) erros.novaSenha = nova;
  else if (c.novaSenha === c.senhaAtual) erros.novaSenha = 'A nova senha precisa ser diferente da atual.';
  return { erros, senhaAtual: c.senhaAtual, novaSenha: c.novaSenha };
}
