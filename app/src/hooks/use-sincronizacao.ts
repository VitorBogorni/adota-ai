// A fila tenta enviar ao abrir o app, a cada 10 s, quando a internet volta e quando o app
// volta do segundo plano.

import { useEffect } from 'react';

import { vibrarErro, vibrarSucesso } from '../adapters/vibracao';
import { avisar } from '../components/avisos';
import type { ResultadoSincronizacao } from '../services/fila-envio';
import { lerFila, sincronizarFila } from '../services/fila-envio';

export const INTERVALO_FILA_MS = Number(import.meta.env.VITE_INTERVALO_FILA_MS) || 10_000;

/** Sincroniza e avisa o usuário do que foi enviado ou recusado. */
export async function sincronizarComAviso(): Promise<ResultadoSincronizacao> {
  const r = await sincronizarFila();
  if (r.enviados.length) {
    vibrarSucesso();
    void avisar({
      tipo: 'sucesso',
      mensagem:
        r.enviados.length === 1
          ? `${r.enviados[0].nome} foi enviado ao servidor.`
          : `${r.enviados.length} cadastros da fila foram enviados ao servidor.`,
    });
  }
  if (r.recusados.length) {
    vibrarErro();
    void avisar({
      tipo: 'erro',
      mensagem: `O servidor recusou ${r.recusados.map((i) => i.dados.nome).join(', ')}. Veja na fila, na aba Pets.`,
    });
  }
  return r;
}

async function temPendente(): Promise<boolean> {
  return (await lerFila()).some((i) => !i.recusado);
}

/** Liga a sincronização automática enquanto o app está aberto. Usado uma vez, no App. */
export function useSincronizacaoDaFila(): void {
  useEffect(() => {
    let ativo = true;
    const tentar = async () => {
      if (ativo && (await temPendente())) await sincronizarComAviso();
    };
    const tentarAgora = () => void tentar();
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') tentarAgora();
    };

    window.addEventListener('online', tentarAgora);
    document.addEventListener('visibilitychange', aoVoltar);
    const timer = setInterval(tentarAgora, INTERVALO_FILA_MS);
    tentarAgora();

    return () => {
      ativo = false;
      window.removeEventListener('online', tentarAgora);
      document.removeEventListener('visibilitychange', aoVoltar);
      clearInterval(timer);
    };
  }, []);
}
