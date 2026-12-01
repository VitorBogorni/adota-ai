// Regras do formulário de pet. Não dependem da tela: recebem os textos dos campos
// e devolvem a mensagem de erro de cada um (ou o pet pronto para enviar à API).
//
// Obrigatórios: nome, espécie, sexo, porte, idade, data do resgate, telefone, descrição.
// Regras adicionais:
//   tamanho   nome 2 a 40, raça até 40, descrição 10 a 300 caracteres
//   formato   nome só com letras; telefone com DDD; idade número inteiro; URL do servidor
//   intervalo idade de 0 a 30 anos; data do resgate entre 01/01/2000 e hoje

import { hojeIso, somenteDigitos } from './formatacao';
import type { FormPet, PetEntrada } from './pet';
import { ESPECIES, PORTES, SEXOS } from './pet';

export type CampoPet = keyof FormPet;
export type ErrosPet = Partial<Record<CampoPet, string>>;

export type ResultadoValidacao = { valido: true; dados: PetEntrada } | { valido: false; erros: ErrosPet };

export const LIMITES = {
  nome: { min: 2, max: 40 },
  raca: { max: 40 },
  descricao: { min: 10, max: 300 },
  idade: { min: 0, max: 30 },
  dataMinima: '2000-01-01',
} as const;

const NOME_VALIDO = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;

function dataExiste(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d));
  return data.getUTCFullYear() === a && data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
}

/** Erro de um campo só (usado quando o usuário sai do campo). */
export function validarCampo(campo: CampoPet, form: FormPet, hoje: string = hojeIso()): string | undefined {
  switch (campo) {
    case 'nome': {
      const nome = form.nome.trim();
      if (!nome) return 'Informe o nome.';
      if (nome.length < LIMITES.nome.min || nome.length > LIMITES.nome.max) return 'Use de 2 a 40 caracteres.';
      if (!NOME_VALIDO.test(nome)) return 'Use só letras, espaço, hífen ou apóstrofo.';
      return undefined;
    }
    case 'especie':
      return Object.hasOwn(ESPECIES, form.especie) ? undefined : 'Escolha a espécie.';
    case 'sexo':
      return Object.hasOwn(SEXOS, form.sexo) ? undefined : 'Escolha o sexo.';
    case 'porte':
      return Object.hasOwn(PORTES, form.porte) ? undefined : 'Escolha o porte.';
    case 'idade': {
      const idade = form.idade.trim();
      if (!idade) return 'Informe a idade em anos (0 para filhote).';
      if (!/^\d+$/.test(idade)) return 'Use um número inteiro, sem vírgula.';
      const n = Number(idade);
      if (n < LIMITES.idade.min || n > LIMITES.idade.max) return 'A idade deve ficar entre 0 e 30 anos.';
      return undefined;
    }
    case 'raca':
      return form.raca.trim().length > LIMITES.raca.max ? 'Use no máximo 40 caracteres.' : undefined;
    case 'dataResgate': {
      const data = form.dataResgate.trim();
      if (!data) return 'Informe a data do resgate.';
      if (!dataExiste(data)) return 'Data inválida.';
      if (data > hoje) return 'A data não pode ser no futuro.';
      if (data < LIMITES.dataMinima) return 'A data deve ser de 2000 em diante.';
      return undefined;
    }
    case 'telefone': {
      const d = somenteDigitos(form.telefone);
      if (!d) return 'Informe o telefone para contato.';
      if (!/^[1-9][1-9]\d{8,9}$/.test(d) || (d.length === 11 && d[2] !== '9')) {
        return 'Telefone inválido. Use DDD + número, ex.: (51) 99999-1234.';
      }
      return undefined;
    }
    case 'descricao': {
      const texto = form.descricao.trim();
      if (!texto) return 'Conte um pouco sobre o pet.';
      if (texto.length < LIMITES.descricao.min || texto.length > LIMITES.descricao.max) {
        return `Use de 10 a 300 caracteres (agora: ${texto.length}).`;
      }
      return undefined;
    }
    case 'vacinado':
    case 'castrado':
      return undefined;
  }
}

/** Ordem dos campos na tela: o primeiro com erro recebe o foco. */
export const ORDEM_CAMPOS: CampoPet[] = [
  'nome',
  'especie',
  'sexo',
  'porte',
  'idade',
  'raca',
  'dataResgate',
  'vacinado',
  'castrado',
  'telefone',
  'descricao',
];

/** Valida o formulário inteiro e, se estiver tudo certo, monta o corpo da requisição. */
export function validarFormPet(form: FormPet, hoje: string = hojeIso()): ResultadoValidacao {
  const erros: ErrosPet = {};
  for (const campo of ORDEM_CAMPOS) {
    const erro = validarCampo(campo, form, hoje);
    if (erro) erros[campo] = erro;
  }
  if (Object.keys(erros).length > 0) return { valido: false, erros };

  return {
    valido: true,
    dados: {
      nome: form.nome.trim().replace(/\s+/g, ' '),
      especie: form.especie as PetEntrada['especie'],
      sexo: form.sexo as PetEntrada['sexo'],
      porte: form.porte as PetEntrada['porte'],
      idadeAnos: Number(form.idade.trim()),
      raca: form.raca.trim(),
      dataResgate: form.dataResgate.trim(),
      telefone: somenteDigitos(form.telefone),
      descricao: form.descricao.trim(),
      vacinado: form.vacinado,
      castrado: form.castrado,
    },
  };
}

/** Endereço do servidor na tela "Servidor": precisa ser http(s)://host[:porta]. */
export function validarUrlServidor(texto: string): string | undefined {
  const url = texto.trim();
  if (!url) return 'Informe o endereço do servidor.';
  let analisada: URL;
  try {
    analisada = new URL(url);
  } catch {
    return 'Endereço inválido. Exemplo: http://192.168.0.10:3333';
  }
  if (analisada.protocol !== 'http:' && analisada.protocol !== 'https:') return 'Use http:// ou https://';
  if (!analisada.hostname) return 'Falta o nome ou o IP do servidor.';
  return undefined;
}
