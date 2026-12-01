import { useEffect, useState } from 'react';

import type { EspecieComRacas } from '../domain/racas';
import { temSugestaoDeRaca } from '../domain/racas';
import { ErroApi } from '../services/http';
import { FONTES, listarRacas } from '../services/racas-service';

type Resultado = { especie: EspecieComRacas; racas: string[] } | { especie: EspecieComRacas; erro: ErroApi };

export interface EstadoRacas {
  estado: 'inativo' | 'carregando' | 'ok' | 'erro';
  racas: string[];
  /** Nome da API pública (dog.ceo ou catfact.ninja). */
  fonte: string;
  erro: ErroApi | null;
  tentarDeNovo: () => void;
}

/** Raças da espécie escolhida, buscadas na API pública. "inativo" para espécie sem lista. */
export function useRacas(especie: string): EstadoRacas {
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [versao, setVersao] = useState(0);
  const ativa = temSugestaoDeRaca(especie) ? especie : null;

  useEffect(() => {
    if (!ativa) return;
    let atual = true;
    listarRacas(ativa).then(
      (racas) => {
        if (atual) setResultado({ especie: ativa, racas });
      },
      (e: unknown) => {
        if (!atual) return;
        setResultado({
          especie: ativa,
          erro: e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada.'),
        });
      },
    );
    return () => {
      atual = false;
    };
  }, [ativa, versao]);

  function tentarDeNovo() {
    setResultado(null);
    setVersao((v) => v + 1);
  }

  if (!ativa) return { estado: 'inativo', racas: [], fonte: '', erro: null, tentarDeNovo };
  const fonte = FONTES[ativa].nome;
  if (!resultado || resultado.especie !== ativa)
    return { estado: 'carregando', racas: [], fonte, erro: null, tentarDeNovo };
  if ('erro' in resultado) return { estado: 'erro', racas: [], fonte, erro: resultado.erro, tentarDeNovo };
  return { estado: 'ok', racas: resultado.racas, fonte, erro: null, tentarDeNovo };
}
