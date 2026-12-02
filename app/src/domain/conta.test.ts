import { describe, expect, it } from 'vitest';

import type { FormConta } from './conta';
import { contaParaEnvio, iniciais, validarEntrada, validarNovaConta, validarTrocaSenha } from './conta';

const CONTA: FormConta = {
  nome: 'ONG Patinhas',
  email: 'patinhas@exemplo.com.br',
  telefone: '(51) 98888-7777',
  senha: 'patinhas2026',
  confirmacao: 'patinhas2026',
};

describe('validarEntrada (login)', () => {
  it('aponta o que falta; não julga a senha (isso é com o servidor)', () => {
    expect(validarEntrada('', '')).toEqual({ email: 'Informe o e-mail.', senha: 'Informe a senha.' });
    expect(validarEntrada('   ', 'x')).toEqual({ email: 'Informe o e-mail.' });
    expect(validarEntrada('a@b.com', 'x')).toEqual({});
  });
});

describe('validarNovaConta', () => {
  it('aceita a conta válida', () => {
    expect(validarNovaConta(CONTA)).toEqual({});
  });

  it('senha: 8 caracteres no mínimo, com letras e números', () => {
    const erro = (senha: string) => validarNovaConta({ ...CONTA, senha, confirmacao: senha }).senha;
    expect(erro('abc1234')).toBeDefined(); // 7
    expect(erro('a'.repeat(7) + '1')).toBeUndefined(); // 8
    expect(erro('somenteletras')).toBeDefined();
    expect(erro('12345678')).toBeDefined();
    expect(erro('a1'.repeat(36))).toBeUndefined(); // 72
    expect(erro('a1'.repeat(36) + 'x')).toBeDefined(); // 73
  });

  it('confirmação precisa ser igual à senha', () => {
    expect(validarNovaConta({ ...CONTA, confirmacao: 'outra2026' }).confirmacao).toBe('As senhas não são iguais.');
    expect(validarNovaConta({ ...CONTA, confirmacao: '' }).confirmacao).toBe('Repita a senha.');
  });

  it('nome com trim() e length; e-mail e telefone no formato', () => {
    expect(validarNovaConta({ ...CONTA, nome: '   ' }).nome).toBeDefined();
    expect(validarNovaConta({ ...CONTA, nome: ' A ' }).nome).toBe('Use de 2 a 60 caracteres.');
    expect(validarNovaConta({ ...CONTA, nome: 'a'.repeat(61) }).nome).toBeDefined();
    expect(validarNovaConta({ ...CONTA, email: 'ong@' }).email).toBeDefined();
    expect(validarNovaConta({ ...CONTA, telefone: '5112' }).telefone).toBeDefined();
  });

  it('envia o e-mail em minúsculas e o telefone só com dígitos', () => {
    expect(contaParaEnvio({ ...CONTA, email: ' Patinhas@Exemplo.com.br ', nome: ' ONG   Patinhas ' })).toEqual({
      nome: 'ONG Patinhas',
      email: 'patinhas@exemplo.com.br',
      telefone: '51988887777',
      senha: 'patinhas2026',
    });
  });
});

describe('validarTrocaSenha', () => {
  it('exige a atual, uma nova válida e diferente, e a confirmação igual', () => {
    expect(validarTrocaSenha('', '', '')).toEqual({
      senhaAtual: 'Informe a senha atual.',
      novaSenha: 'Informe a senha.',
      confirmacao: 'Repita a nova senha.',
    });
    expect(validarTrocaSenha('velha2026', 'velha2026', 'velha2026').novaSenha).toBeDefined();
    expect(validarTrocaSenha('velha2026', 'nova20266', 'nova2026x').confirmacao).toBeDefined();
    expect(validarTrocaSenha('velha2026', 'nova20266', 'nova20266')).toEqual({});
  });
});

describe('iniciais', () => {
  it('pega as duas primeiras palavras', () => {
    expect(iniciais('ONG Patinhas do Sul')).toBe('OP');
    expect(iniciais('maria')).toBe('M');
  });
});
