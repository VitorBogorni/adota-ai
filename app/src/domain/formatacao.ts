// Formatação para exibir na tela. Funções puras, testadas em validacao-pet.test.ts.

import type { FormPet, Pet } from './pet';

export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

/** Máscara do telefone enquanto digita: (51) 99999-1234 ou (51) 3333-1234. */
export function formatarTelefone(texto: string): string {
  const d = somenteDigitos(texto).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = d.length === 11 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export function idadeTexto(anos: number): string {
  if (anos === 0) return 'Filhote (menos de 1 ano)';
  return anos === 1 ? '1 ano' : `${anos} anos`;
}

/** AAAA-MM-DD → DD/MM/AAAA */
export function dataBr(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

/** Data de hoje no aparelho, em AAAA-MM-DD (o campo de data usa esse formato). */
export function hojeIso(agora: Date = new Date()): string {
  const m = String(agora.getMonth() + 1).padStart(2, '0');
  const d = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${m}-${d}`;
}

/** Preenche o formulário de edição com os dados do pet. */
export function petParaForm(pet: Pet): FormPet {
  return {
    nome: pet.nome,
    especie: pet.especie,
    sexo: pet.sexo,
    porte: pet.porte,
    idade: String(pet.idadeAnos),
    raca: pet.raca,
    dataResgate: pet.dataResgate,
    telefone: formatarTelefone(pet.telefone),
    descricao: pet.descricao,
    vacinado: pet.vacinado,
    castrado: pet.castrado,
  };
}
