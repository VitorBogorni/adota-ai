// Contas do app: quem usa (ONG ou protetor) e as regras dos formulários de login,
// cadastro e troca de senha. Sem React e sem rede; as mesmas regras valem na API.

import { somenteDigitos } from './formatacao';

export type Papel = 'admin' | 'cliente';

/** Conta como a API devolve (nunca vem a senha). */
export interface Usuario {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  papel: Papel;
  criadoEm: string;
}

/** O que fica guardado no aparelho depois do login. */
export interface Sessao {
  token: string;
  usuario: Usuario;
}

/** Conta na lista do administrador. */
export interface ContaResumo extends Usuario {
  pets: number;
  adotados: number;
}

export const SENHA_MIN = 8;
export const SENHA_MAX = 72;
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type Erros<C extends string> = Partial<Record<C, string>>;

export function erroEmail(email: string): string | undefined {
  const e = email.trim();
  if (!e) return 'Informe o e-mail.';
  if (e.length > 120 || !EMAIL_VALIDO.test(e)) return 'E-mail inválido. Exemplo: ong@exemplo.com.br';
  return undefined;
}

export function erroSenhaNova(senha: string): string | undefined {
  if (!senha) return 'Informe a senha.';
  if (senha.length < SENHA_MIN) return `A senha precisa de pelo menos ${SENHA_MIN} caracteres.`;
  if (senha.length > SENHA_MAX) return `Use no máximo ${SENHA_MAX} caracteres.`;
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.';
  return undefined;
}

function erroTelefone(telefone: string): string | undefined {
  const d = somenteDigitos(telefone);
  if (!d) return 'Informe o telefone para contato.';
  if (!/^[1-9][1-9]\d{8,9}$/.test(d) || (d.length === 11 && d[2] !== '9')) {
    return 'Telefone inválido. Use DDD + número, ex.: (51) 99999-1234.';
  }
  return undefined;
}

function semVazios<C extends string>(erros: Erros<C>): Erros<C> {
  return Object.fromEntries(Object.entries(erros).filter(([, v]) => v !== undefined)) as Erros<C>;
}

// ---- Entrar ----

export type CampoEntrada = 'email' | 'senha';

/** No login só confere se veio algo: quem diz se a senha está certa é o servidor. */
export function validarEntrada(email: string, senha: string): Erros<CampoEntrada> {
  return semVazios({
    email: email.trim() ? undefined : 'Informe o e-mail.',
    senha: senha ? undefined : 'Informe a senha.',
  });
}

// ---- Criar conta ----

export interface FormConta {
  nome: string;
  email: string;
  telefone: string;
  senha: string;
  confirmacao: string;
}

export type CampoConta = keyof FormConta;
export const ORDEM_CAMPOS_CONTA: CampoConta[] = ['nome', 'email', 'telefone', 'senha', 'confirmacao'];

export function validarNovaConta(form: FormConta): Erros<CampoConta> {
  const nome = form.nome.trim().replace(/\s+/g, ' ');
  return semVazios({
    nome: !nome
      ? 'Informe o nome da ONG ou o seu nome.'
      : nome.length < 2 || nome.length > 60
        ? 'Use de 2 a 60 caracteres.'
        : undefined,
    email: erroEmail(form.email),
    telefone: erroTelefone(form.telefone),
    senha: erroSenhaNova(form.senha),
    confirmacao: !form.confirmacao
      ? 'Repita a senha.'
      : form.confirmacao !== form.senha
        ? 'As senhas não são iguais.'
        : undefined,
  });
}

/** Corpo do POST /auth/cadastro. */
export function contaParaEnvio(form: FormConta): { nome: string; email: string; telefone: string; senha: string } {
  return {
    nome: form.nome.trim().replace(/\s+/g, ' '),
    email: form.email.trim().toLowerCase(),
    telefone: somenteDigitos(form.telefone),
    senha: form.senha,
  };
}

// ---- Trocar senha ----

export type CampoTrocaSenha = 'senhaAtual' | 'novaSenha' | 'confirmacao';

export function validarTrocaSenha(senhaAtual: string, novaSenha: string, confirmacao: string): Erros<CampoTrocaSenha> {
  const erroNova = erroSenhaNova(novaSenha);
  return semVazios({
    senhaAtual: senhaAtual ? undefined : 'Informe a senha atual.',
    novaSenha: erroNova ?? (novaSenha === senhaAtual ? 'A nova senha precisa ser diferente da atual.' : undefined),
    confirmacao: !confirmacao
      ? 'Repita a nova senha.'
      : confirmacao !== novaSenha
        ? 'As senhas não são iguais.'
        : undefined,
  });
}

/** Primeira letra de cada uma das duas primeiras palavras, para o avatar. */
export function iniciais(nome: string): string {
  return nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}
