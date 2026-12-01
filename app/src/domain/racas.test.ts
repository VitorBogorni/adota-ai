// Conversão das listas das APIs públicas e filtro das sugestões.

import { describe, expect, it } from 'vitest';

import { RACA_SRD, racasDaCatFact, racasDaDogCeo, sugerirRacas, temSugestaoDeRaca } from './racas';
import { LIMITES } from './validacao-pet';

describe('temSugestaoDeRaca', () => {
  it('só cães e gatos têm sugestões', () => {
    expect(temSugestaoDeRaca('cachorro')).toBe(true);
    expect(temSugestaoDeRaca('gato')).toBe(true);
    expect(temSugestaoDeRaca('outro')).toBe(false);
    expect(temSugestaoDeRaca('')).toBe(false);
  });
});

describe('racasDaDogCeo', () => {
  // Recorte do formato real de GET https://dog.ceo/api/breeds/list/all
  const DOG_CEO = {
    affenpinscher: [],
    australian: ['kelpie'],
    bulldog: ['english', 'french'],
    cotondetulear: [],
    german: ['shepherd'],
    labrador: [],
    mix: [],
    poodle: ['toy'],
    terrier: ['westhighland'],
  };
  const racas = racasDaDogCeo(DOG_CEO);

  it('começa pelo SRD, a "raça" mais comum entre os resgatados', () => {
    expect(racas[0]).toBe(RACA_SRD.cachorro);
  });

  it('traduz as raças conhecidas no Brasil e junta sub-raça com raça', () => {
    expect(racas).toEqual(
      expect.arrayContaining([
        'Pastor Alemão',
        'Buldogue Francês',
        'Buldogue Inglês',
        'Labrador',
        'Poodle',
        'Poodle Toy',
        'West Highland Terrier',
        'Coton de Tulear',
        'Australian Kelpie',
        'Affenpinscher',
      ]),
    );
    expect(racas).not.toContain('Shepherd German');
    expect(racas).not.toContain('Mix');
  });

  it('as populares vêm primeiro; o resto em ordem alfabética', () => {
    expect(racas.indexOf('Poodle')).toBeLessThan(racas.indexOf('Affenpinscher'));
    expect(racas.indexOf('Labrador')).toBeLessThan(racas.indexOf('Affenpinscher'));
    const resto = racas.slice(racas.indexOf('Affenpinscher'));
    expect(resto).toEqual([...resto].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  });

  it('não repete nomes e todos cabem no campo Raça', () => {
    expect(new Set(racas).size).toBe(racas.length);
    for (const nome of racas) expect(nome.length).toBeLessThanOrEqual(LIMITES.raca.max);
  });

  it('raça traduzida que a API não devolveu não aparece', () => {
    expect(racas).not.toContain('Shih Tzu');
  });
});

describe('racasDaCatFact', () => {
  it('limpa os nomes, tira repetidos e traduz as populares', () => {
    const racas = racasDaCatFact([
      { breed: 'Abyssinian' },
      { breed: 'Persian (Modern Persian Cat)' },
      { breed: 'Persian (Traditional Persian Cat)' },
      { breed: 'Foldex[4]' },
      { breed: 'Himalayan, or Colorpoint Persian' },
      { breed: 'Siamese' },
      { breed: '  ' },
    ]);
    expect(racas).toEqual([RACA_SRD.gato, 'Persa', 'Siamês', 'Himalaia', 'Abyssinian', 'Foldex']);
  });
});

describe('sugerirRacas', () => {
  const racas = [
    'SRD (vira-lata)',
    'Shih Tzu',
    'Poodle',
    'Pastor Alemão',
    'Golden Retriever',
    'Pastor Australiano',
    'Buldogue Francês',
    'Affenpinscher',
    'Bull Terrier',
  ];

  it('sem texto, mostra as primeiras (SRD e populares)', () => {
    expect(sugerirRacas(racas, '')).toEqual(racas.slice(0, 6));
    expect(sugerirRacas(racas, '   ', 2)).toEqual(racas.slice(0, 2));
  });

  it('acha pelo começo do nome, de qualquer palavra ou pelo meio, sem ligar para acento', () => {
    expect(sugerirRacas(racas, 'pas')).toEqual(['Pastor Alemão', 'Pastor Australiano']);
    expect(sugerirRacas(racas, 'ret')).toEqual(['Golden Retriever']);
    expect(sugerirRacas(racas, 'FRANCES')).toEqual(['Buldogue Francês']);
    expect(sugerirRacas(racas, 'pinsch')).toEqual(['Affenpinscher']);
    expect(sugerirRacas(racas, 'vira')).toEqual(['SRD (vira-lata)']);
    expect(sugerirRacas(racas, ' srd ')).toEqual(['SRD (vira-lata)']);
  });

  it('ordena: começo do nome, depois começo de palavra, depois meio', () => {
    const lista = ['Pastor Australiano', 'Pastor Alemão', 'Alaskan Malamute'];
    expect(sugerirRacas(lista, 'al')).toEqual(['Alaskan Malamute', 'Pastor Alemão', 'Pastor Australiano']);
  });

  it('não sugere nada quando o texto já é uma raça da lista', () => {
    expect(sugerirRacas(racas, 'poodle')).toEqual([]);
    expect(sugerirRacas(racas, 'pastor alemao')).toEqual([]);
  });

  it('respeita o máximo', () => {
    expect(sugerirRacas(racas, 'a', 3)).toHaveLength(3);
  });
});
