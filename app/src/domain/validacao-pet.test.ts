import { describe, expect, it } from 'vitest';

import { dataBr, formatarTelefone, idadeTexto } from './formatacao';
import type { FormPet } from './pet';
import { validarCampo, validarFormPet, validarUrlServidor } from './validacao-pet';

const HOJE = '2026-11-30';

const VALIDO: FormPet = {
  nome: '  Caramelo  ',
  especie: 'cachorro',
  sexo: 'macho',
  porte: 'medio',
  idade: '3',
  raca: 'SRD',
  dataResgate: '2026-11-22',
  telefone: '(51) 99999-1234',
  descricao: 'Dócil e brincalhão, adora crianças.',
  vacinado: true,
  castrado: false,
};

describe('validarFormPet', () => {
  it('aceita um formulário válido e monta o corpo da requisição', () => {
    const r = validarFormPet(VALIDO, HOJE);
    expect(r.valido).toBe(true);
    if (!r.valido) return;
    expect(r.dados.nome).toBe('Caramelo');
    expect(r.dados.idadeAnos).toBe(3);
    expect(r.dados.telefone).toBe('51999991234');
  });

  it('aponta todos os obrigatórios do formulário vazio', () => {
    const vazio: FormPet = {
      ...VALIDO,
      nome: '',
      especie: '',
      sexo: '',
      porte: '',
      idade: '',
      raca: '',
      dataResgate: '',
      telefone: '',
      descricao: '',
    };
    const r = validarFormPet(vazio, HOJE);
    expect(r.valido).toBe(false);
    if (r.valido) return;
    expect(Object.keys(r.erros).sort()).toEqual(
      ['dataResgate', 'descricao', 'especie', 'idade', 'nome', 'porte', 'sexo', 'telefone'].sort(),
    );
  });
});

describe('regras de cada campo', () => {
  const erro = (campo: keyof FormPet, valor: string) => validarCampo(campo, { ...VALIDO, [campo]: valor }, HOJE);

  it('nome: de 2 a 40 caracteres, só letras', () => {
    expect(erro('nome', 'A')).toBeDefined();
    expect(erro('nome', 'Ab')).toBeUndefined();
    expect(erro('nome', 'a'.repeat(40))).toBeUndefined();
    expect(erro('nome', 'a'.repeat(41))).toBeDefined();
    expect(erro('nome', 'Rex 2')).toBeDefined();
    expect(erro('nome', "Pé-de-Moleque d'Ouro")).toBeUndefined();
  });

  it('idade: inteiro entre 0 e 30', () => {
    for (const ok of ['0', '1', '30']) expect(erro('idade', ok)).toBeUndefined();
    for (const ruim of ['-1', '31', '2,5', '2.5', 'dois', '']) expect(erro('idade', ruim)).toBeDefined();
  });

  it('data do resgate: existe, não é futura e é de 2000 em diante', () => {
    expect(erro('dataResgate', '2026-11-30')).toBeUndefined();
    expect(erro('dataResgate', '2026-12-01')).toMatch(/futuro/);
    expect(erro('dataResgate', '1999-12-31')).toMatch(/2000/);
    expect(erro('dataResgate', '2026-02-30')).toMatch(/inválida/);
  });

  it('telefone: DDD + 8 ou 9 dígitos; celular começa com 9', () => {
    expect(erro('telefone', '(51) 99999-1234')).toBeUndefined();
    expect(erro('telefone', '(51) 3333-1234')).toBeUndefined();
    expect(erro('telefone', '(51) 89999-1234')).toBeDefined();
    expect(erro('telefone', '9999-1234')).toBeDefined();
    expect(erro('telefone', '(01) 99999-1234')).toBeDefined();
  });

  it('descrição: de 10 a 300 caracteres (sem contar espaços nas pontas)', () => {
    expect(erro('descricao', 'a'.repeat(9))).toBeDefined();
    expect(erro('descricao', `  ${'a'.repeat(9)}  `)).toBeDefined();
    expect(erro('descricao', 'a'.repeat(10))).toBeUndefined();
    expect(erro('descricao', 'a'.repeat(300))).toBeUndefined();
    expect(erro('descricao', 'a'.repeat(301))).toBeDefined();
  });

  it('raça é opcional, mas com no máximo 40 caracteres', () => {
    expect(erro('raca', '')).toBeUndefined();
    expect(erro('raca', 'a'.repeat(41))).toBeDefined();
  });

  it('selects só aceitam as opções da lista', () => {
    expect(erro('especie', 'dragao')).toBeDefined();
    expect(erro('especie', 'constructor')).toBeDefined();
  });
});

describe('validarUrlServidor', () => {
  it('aceita http e https com porta', () => {
    expect(validarUrlServidor('http://192.168.0.10:3333')).toBeUndefined();
    expect(validarUrlServidor('https://abc.trycloudflare.com')).toBeUndefined();
  });
  it('rejeita vazio, sem protocolo e outros protocolos', () => {
    expect(validarUrlServidor('')).toBeDefined();
    expect(validarUrlServidor('192.168.0.10:3333')).toBeDefined();
    expect(validarUrlServidor('ftp://servidor')).toBeDefined();
  });
});

describe('formatação', () => {
  it('máscara de telefone enquanto digita', () => {
    expect(formatarTelefone('5')).toBe('(5');
    expect(formatarTelefone('5199')).toBe('(51) 99');
    expect(formatarTelefone('5133331234')).toBe('(51) 3333-1234');
    expect(formatarTelefone('51999991234')).toBe('(51) 99999-1234');
    expect(formatarTelefone('519999912345678')).toBe('(51) 99999-1234');
  });
  it('idade e data', () => {
    expect(idadeTexto(0)).toMatch(/Filhote/);
    expect(idadeTexto(1)).toBe('1 ano');
    expect(dataBr('2026-11-22')).toBe('22/11/2026');
  });
});
