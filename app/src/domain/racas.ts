// Converte as listas da dog.ceo e da catfact.ninja em nomes em português e filtra as sugestões.

import type { Especie } from './pet';
import { LIMITES } from './validacao-pet';

export type EspecieComRacas = Extract<Especie, 'cachorro' | 'gato'>;

/** Primeira opção da lista: a maioria dos resgatados não tem raça definida. */
export const RACA_SRD: Record<EspecieComRacas, string> = {
  cachorro: 'SRD (vira-lata)',
  gato: 'SRD (sem raça definida)',
};

export function temSugestaoDeRaca(especie: string): especie is EspecieComRacas {
  return especie === 'cachorro' || especie === 'gato';
}

// Cães (dog.ceo)
// A dog.ceo devolve { raça: [sub-raças] } em inglês, minúsculo e às vezes com palavras coladas.
// As chaves abaixo são "raça" ou "raça/sub-raça". A ordem é a de popularidade no Brasil:
// essas vêm primeiro na lista.
const CAES_POPULARES: [string, string][] = [
  ['shihtzu', 'Shih Tzu'],
  ['poodle', 'Poodle'],
  ['terrier/yorkshire', 'Yorkshire'],
  ['lhasa', 'Lhasa Apso'],
  ['pomeranian', 'Lulu da Pomerânia'],
  ['pinscher/miniature', 'Pinscher'],
  ['bulldog/french', 'Buldogue Francês'],
  ['labrador', 'Labrador'],
  ['retriever/golden', 'Golden Retriever'],
  ['german/shepherd', 'Pastor Alemão'],
  ['collie/border', 'Border Collie'],
  ['dachshund', 'Dachshund (salsicha)'],
  ['pitbull', 'Pit Bull'],
  ['rottweiler', 'Rottweiler'],
  ['beagle', 'Beagle'],
  ['maltese', 'Maltês'],
  ['husky', 'Husky Siberiano'],
  ['pug', 'Pug'],
  ['chihuahua', 'Chihuahua'],
  ['schnauzer/miniature', 'Schnauzer Miniatura'],
  ['boxer', 'Boxer'],
  ['chow', 'Chow Chow'],
  ['dalmatian', 'Dálmata'],
  ['doberman', 'Dobermann'],
  ['bulldog/english', 'Buldogue Inglês'],
  ['spaniel/cocker', 'Cocker Spaniel'],
  ['akita', 'Akita'],
  ['australian/shepherd', 'Pastor Australiano'],
  ['malinois', 'Pastor Belga Malinois'],
  ['dane/great', 'Dogue Alemão'],
  ['stbernard', 'São Bernardo'],
  ['sharpei', 'Shar Pei'],
  ['shiba', 'Shiba Inu'],
  ['samoyed', 'Samoieda'],
  ['malamute', 'Malamute do Alasca'],
];

/** Traduções que não entram entre as populares. */
const CAES_OUTROS_NOMES: Record<string, string> = {
  'poodle/toy': 'Poodle Toy',
  'poodle/miniature': 'Poodle Miniatura',
  'poodle/medium': 'Poodle Médio',
  'poodle/standard': 'Poodle Gigante',
  'schnauzer/giant': 'Schnauzer Gigante',
};

/** "mix" é "mestiço": já coberto pelo SRD. */
const CAES_IGNORAR = new Set(['mix']);

/** Palavras que a dog.ceo escreve coladas. */
const PALAVRAS_COLADAS: Record<string, string> = {
  bullterrier: 'Bull Terrier',
  cattledog: 'Cattle Dog',
  cotondetulear: 'Coton de Tulear',
  danishswedish: 'Danish-Swedish',
  flatcoated: 'Flat-Coated',
  germanlonghair: 'German Longhair',
  kerryblue: 'Kerry Blue',
  mexicanhairless: 'Mexican Hairless',
  waterdog: 'Water Dog',
  westhighland: 'West Highland',
};

/** Raças cuja chave é um adjetivo: "australian/kelpie" é "Australian Kelpie", não o contrário. */
const RACA_ANTES_DA_SUB = new Set(['african', 'australian', 'danishswedish', 'finnish', 'german', 'rough']);

function palavra(chave: string): string {
  return PALAVRAS_COLADAS[chave] ?? chave.charAt(0).toUpperCase() + chave.slice(1);
}

function nomeDoCao(raca: string, sub?: string): string {
  const chave = sub ? `${raca}/${sub}` : raca;
  const traduzido = CAES_OUTROS_NOMES[chave] ?? CAES_POPULARES.find(([k]) => k === chave)?.[1];
  if (traduzido) return traduzido;
  if (!sub) return palavra(raca);
  return RACA_ANTES_DA_SUB.has(raca) ? `${palavra(raca)} ${palavra(sub)}` : `${palavra(sub)} ${palavra(raca)}`;
}

export function racasDaDogCeo(lista: Record<string, string[]>): string[] {
  const nomes: string[] = [];
  for (const [raca, subs] of Object.entries(lista)) {
    if (CAES_IGNORAR.has(raca)) continue;
    // Raça com sub-raças: a raça sozinha só entra se tiver nome em português (ex.: Poodle).
    if (!subs.length || CAES_POPULARES.some(([k]) => k === raca)) nomes.push(nomeDoCao(raca));
    for (const sub of subs) nomes.push(nomeDoCao(raca, sub));
  }
  return montarLista(
    RACA_SRD.cachorro,
    nomes,
    CAES_POPULARES.map(([, nome]) => nome),
  );
}

// Gatos (catfact.ninja)
const GATOS_POPULARES: [string, string][] = [
  ['Persian', 'Persa'],
  ['Siamese', 'Siamês'],
  ['Maine Coon', 'Maine Coon'],
  ['Brazilian Shorthair', 'Pelo Curto Brasileiro'],
  ['Turkish Angora', 'Angorá Turco'],
  ['Ragdoll', 'Ragdoll'],
  ['Sphynx', 'Sphynx'],
  ['British Shorthair', 'British Shorthair'],
  ['Bengal', 'Bengal'],
  ['Himalayan', 'Himalaia'],
  ['Exotic Shorthair', 'Exótico'],
  ['Russian Blue', 'Azul Russo'],
  ['Norwegian Forest cat', 'Norueguês da Floresta'],
  ['Scottish Fold', 'Scottish Fold'],
  ['Birman', 'Sagrado da Birmânia'],
];

/** "Persian (Modern Persian Cat)" → "Persian"; "Himalayan, or Colorpoint Persian" → "Himalayan"; "Foldex[4]" → "Foldex". */
function limparNomeDoGato(nome: string): string {
  return nome
    .split(', or ')[0]
    .replace(/\[\d+\]/g, '')
    .replace(/\s*\(.*\)\s*/g, ' ')
    .trim();
}

export function racasDaCatFact(lista: { breed: string }[]): string[] {
  const nomes = lista
    .map((g) => limparNomeDoGato(g.breed))
    .filter(Boolean)
    .map((nome) => GATOS_POPULARES.find(([en]) => en === nome)?.[1] ?? nome);
  return montarLista(
    RACA_SRD.gato,
    nomes,
    GATOS_POPULARES.map(([, nome]) => nome),
  );
}

// Comum

/** SRD, depois as populares (na ordem dada), depois o resto em ordem alfabética. Sem repetidos. */
function montarLista(srd: string, nomes: string[], populares: string[]): string[] {
  const unicos = new Set(nomes.filter((n) => n.length <= LIMITES.raca.max));
  const primeiro = populares.filter((n) => unicos.has(n));
  const resto = [...unicos].filter((n) => !primeiro.includes(n)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return [srd, ...primeiro, ...resto];
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Até `max` raças que combinam com o texto, sem ligar para acento ou maiúscula.
 * Ordem: o nome começa com o texto; alguma palavra começa com ele; ele aparece no meio.
 * Sem texto, devolve as primeiras (SRD e populares). Se o texto já é uma raça, nada.
 */
export function sugerirRacas(racas: string[], texto: string, max = 6): string[] {
  const termo = normalizar(texto);
  if (!termo) return racas.slice(0, max);
  if (racas.some((r) => normalizar(r) === termo)) return [];

  const grupos: string[][] = [[], [], []];
  for (const raca of racas) {
    const nome = normalizar(raca);
    if (nome.startsWith(termo)) grupos[0].push(raca);
    else if (nome.split(/[\s(-]+/).some((p) => p.startsWith(termo))) grupos[1].push(raca);
    else if (nome.includes(termo)) grupos[2].push(raca);
  }
  return grupos.flat().slice(0, max);
}
