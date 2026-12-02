// Aba "Contas" (só administrador): as ONGs e protetores cadastrados e quantos pets cada um tem.

import {
  IonBadge,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useEffect, useRef, useState } from 'react';

import EstadoErro from '../components/EstadoErro';
import type { ContaResumo } from '../domain/conta';
import { iniciais } from '../domain/conta';
import { dataBr, formatarTelefone } from '../domain/formatacao';
import { useAoVoltarParaTela } from '../hooks/use-ao-voltar-para-tela';
import { listarContas } from '../services/conta-service';
import { ErroApi } from '../services/http';

export default function ContasPage(): React.JSX.Element {
  const [contas, setContas] = useState<ContaResumo[] | null>(null);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);
  const refresher = useRef<HTMLIonRefresherElement | null>(null);

  useEffect(() => {
    let atual = true;
    const terminar = () => {
      setCarregando(false);
      void refresher.current?.complete();
      refresher.current = null;
    };
    listarContas().then(
      (lista) => {
        if (!atual) return;
        setContas(lista);
        setErro(null);
        terminar();
      },
      (e: unknown) => {
        if (!atual) return;
        setErro(e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada.'));
        terminar();
      },
    );
    return () => {
      atual = false;
    };
  }, [versao]);

  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  useAoVoltarParaTela(carregar);

  const clientes = contas?.filter((c) => c.papel === 'cliente').length ?? 0;
  const pets = contas?.reduce((soma, c) => soma + c.pets, 0) ?? 0;
  const adotados = contas?.reduce((soma, c) => soma + c.adotados, 0) ?? 0;

  function conteudo() {
    if (contas === null && carregando) {
      return (
        <IonList aria-busy="true" aria-label="Carregando contas">
          {[1, 2, 3].map((n) => (
            <IonItem key={n}>
              <IonLabel>
                <IonSkeletonText animated style={{ width: '50%' }} />
                <IonSkeletonText animated style={{ width: '70%' }} />
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      );
    }
    if (contas === null && erro) {
      return (
        <EstadoErro
          titulo="Não foi possível carregar as contas"
          mensagem={erro.message}
          onTentarDeNovo={carregar}
          tentando={carregando}
        />
      );
    }
    if (!contas) return null;
    return (
      <>
        <div className="resumo-contas" aria-live="polite">
          <div>
            <strong>{clientes}</strong>
            <span>{clientes === 1 ? 'cliente' : 'clientes'}</span>
          </div>
          <div>
            <strong>{pets}</strong>
            <span>pets</span>
          </div>
          <div>
            <strong>{adotados}</strong>
            <span>{adotados === 1 ? 'adotado' : 'adotados'}</span>
          </div>
        </div>
        <IonList data-testid="lista-contas">
          {contas.map((c) => (
            <IonItem key={c.id}>
              <div className="perfil__avatar perfil__avatar--pequeno" slot="start" aria-hidden="true">
                {iniciais(c.nome)}
              </div>
              <IonLabel>
                <h2>
                  {c.nome} {c.papel === 'admin' && <IonBadge color="tertiary">Admin</IonBadge>}
                </h2>
                <p>
                  {c.email} · {formatarTelefone(c.telefone)}
                </p>
                <p>
                  {c.pets === 1 ? '1 pet' : `${c.pets} pets`} · {c.adotados} {c.adotados === 1 ? 'adotado' : 'adotados'}{' '}
                  · desde {dataBr(c.criadoEm)}
                </p>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      </>
    );
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Contas</IonTitle>
          {carregando && contas !== null && (
            <IonSpinner slot="end" name="dots" style={{ marginRight: 12 }} aria-label="Atualizando" />
          )}
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonRefresher
          slot="fixed"
          onIonRefresh={(e) => {
            refresher.current = e.target as HTMLIonRefresherElement;
            carregar();
          }}
        >
          <IonRefresherContent pullingText="Puxe para atualizar" refreshingText="Atualizando…" />
        </IonRefresher>
        <div className="conteudo-limitado">{conteudo()}</div>
      </IonContent>
    </IonPage>
  );
}
