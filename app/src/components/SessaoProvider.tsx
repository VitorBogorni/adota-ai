// Lê a sessão guardada ao abrir o app e acompanha entradas, saídas e sessão vencida.

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import type { EstadoSessao } from '../hooks/use-sessao';
import { ContextoSessao } from '../hooks/use-sessao';
import { assinarSessao, carregarSessao } from '../services/sessao';

import { avisar } from './avisos';

export default function SessaoProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [estado, setEstado] = useState<EstadoSessao>({ carregando: true, usuario: null });

  useEffect(() => {
    let ativo = true;
    const parar = assinarSessao((sessao, motivo) => {
      if (motivo === 'saiu' || motivo === 'expirou') {
        // A área pública monta lendo a URL: sem isto, ela abriria na tela em que a pessoa estava.
        if (motivo === 'saiu') window.history.replaceState(null, '', '/entrar');
      }
      setEstado({ carregando: false, usuario: sessao?.usuario ?? null });
      if (motivo === 'expirou') {
        void avisar({ tipo: 'info', mensagem: 'Sua sessão terminou. Entre de novo para continuar.' });
      }
    });
    carregarSessao().then(
      (sessao) => {
        if (ativo) setEstado({ carregando: false, usuario: sessao?.usuario ?? null });
      },
      () => {
        if (ativo) setEstado({ carregando: false, usuario: null });
      },
    );
    return () => {
      ativo = false;
      parar();
    };
  }, []);

  return <ContextoSessao.Provider value={estado}>{children}</ContextoSessao.Provider>;
}
