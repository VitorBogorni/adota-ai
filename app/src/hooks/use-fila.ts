import { useEffect, useRef, useState } from 'react';

import type { ItemFila } from '../domain/fila';
import { assinarFila, lerFila } from '../services/fila-envio';

/**
 * Itens da fila de envio, sempre atualizados.
 * `aoDiminuir` roda quando a fila encolhe (um cadastro foi enviado ou descartado):
 * a lista de pets usa para recarregar e mostrar o pet que acabou de chegar ao servidor.
 */
export function useFila(aoDiminuir?: () => void): ItemFila[] {
  const [itens, setItens] = useState<ItemFila[]>([]);
  const acao = useRef(aoDiminuir);
  const tamanho = useRef<number | null>(null);

  useEffect(() => {
    acao.current = aoDiminuir;
  });

  useEffect(() => {
    let ativo = true;
    const atualizar = (novos: ItemFila[]) => {
      if (!ativo) return;
      const antes = tamanho.current;
      tamanho.current = novos.length;
      setItens(novos);
      if (antes !== null && novos.length < antes) acao.current?.();
    };
    const parar = assinarFila(atualizar);
    void lerFila().then((inicial) => {
      if (tamanho.current === null) atualizar(inicial);
    });
    return () => {
      ativo = false;
      parar();
    };
  }, []);

  return itens;
}
