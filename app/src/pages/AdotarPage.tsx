// Catálogo de adoção: os pets disponíveis de todas as ONGs e protetores.
// Aberto: funciona sem login (é a primeira tela de quem baixa o app). GET /adocao a cada
// mudança de filtro; puxar para baixo recarrega. O login só é pedido no "Quero adotar".

import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSkeletonText,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';
import { alertCircleOutline, logInOutline, refreshOutline, searchOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';

import EstadoErro from '../components/EstadoErro';
import PetItem from '../components/PetItem';
import type { Especie, PetAdocao } from '../domain/pet';
import { useAoVoltarParaTela } from '../hooks/use-ao-voltar-para-tela';
import { useSessao } from '../hooks/use-sessao';
import { listarParaAdocao } from '../services/adocao-service';
import { ErroApi } from '../services/http';

const FILTROS_ESPECIE: { valor: Especie | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Todas as espécies' },
  { valor: 'cachorro', rotulo: 'Cães' },
  { valor: 'gato', rotulo: 'Gatos' },
  { valor: 'outro', rotulo: 'Outros' },
];

export default function AdotarPage(): React.JSX.Element {
  const router = useIonRouter();
  const logado = useSessao().usuario !== null;
  const [busca, setBusca] = useState('');
  const [especie, setEspecie] = useState<Especie | ''>('');

  const [pets, setPets] = useState<PetAdocao[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<ErroApi | null>(null);

  const [versao, setVersao] = useState(0);
  const refresher = useRef<HTMLIonRefresherElement | null>(null);

  // GET /adocao sempre que um filtro (ou a versão) muda.
  useEffect(() => {
    let atual = true; // resposta de uma busca antiga é descartada
    const terminar = () => {
      setCarregando(false);
      void refresher.current?.complete();
      refresher.current = null;
    };
    listarParaAdocao({ busca, especie }).then(
      (lista) => {
        if (!atual) return;
        setPets(lista);
        setErro(null);
        terminar();
      },
      (e: unknown) => {
        if (!atual) return;
        setErro(e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada ao carregar.'));
        terminar();
      },
    );
    return () => {
      atual = false;
    };
  }, [busca, especie, versao]);

  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  useAoVoltarParaTela(carregar);

  function mudarFiltro<T>(atual: T, novo: T, aplicar: (valor: T) => void) {
    if (atual === novo) return;
    setCarregando(true);
    aplicar(novo);
  }

  const filtrando = busca.trim() !== '' || especie !== '';

  function conteudo() {
    if (pets === null && carregando) {
      return (
        <IonList aria-busy="true" aria-label="Carregando pets">
          {[1, 2, 3, 4].map((n) => (
            <IonItem key={n}>
              <IonSkeletonText animated slot="start" style={{ width: 64, height: 64, borderRadius: 12 }} />
              <IonLabel>
                <h2>
                  <IonSkeletonText animated style={{ width: '45%' }} />
                </h2>
                <p>
                  <IonSkeletonText animated style={{ width: '70%' }} />
                </p>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      );
    }
    if (pets === null && erro) {
      return (
        <EstadoErro
          titulo="Não foi possível carregar os pets"
          mensagem={erro.message}
          onTentarDeNovo={carregar}
          tentando={carregando}
        />
      );
    }
    if (!pets) return null;

    return (
      <>
        {erro && (
          <IonCard color="warning" className="aviso-falha" role="alert">
            <IonCardContent>
              <IonText>
                <strong>
                  <IonIcon icon={alertCircleOutline} aria-hidden="true" /> Não foi possível atualizar.
                </strong>{' '}
                {erro.message}
              </IonText>
              <div>
                <IonButton fill="solid" color="light" onClick={carregar} disabled={carregando}>
                  {carregando ? (
                    <IonSpinner name="crescent" slot="start" />
                  ) : (
                    <IonIcon icon={refreshOutline} slot="start" />
                  )}
                  Tentar novamente
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>
        )}

        <div className="contagem" aria-live="polite">
          {pets.length === 1 ? '1 pet esperando um lar' : `${pets.length} pets esperando um lar`}
          {filtrando ? ' com esses filtros' : ''}
        </div>

        {pets.length === 0 ? (
          <div className="estado">
            <IonIcon icon={searchOutline} aria-hidden="true" />
            <h2>{filtrando ? 'Nenhum pet encontrado' : 'Nenhum pet disponível agora'}</h2>
            <p>
              {filtrando
                ? 'Tente outro nome ou outra espécie.'
                : 'Volte mais tarde: as ONGs cadastram pets novos sempre.'}
            </p>
          </div>
        ) : (
          <IonList>
            {pets.map((pet) => (
              <PetItem
                key={pet.id}
                pet={pet}
                mostrarDono
                prefixoTeste="adocao"
                onAbrir={() => router.push(`/adotar/${pet.id}`)}
              />
            ))}
          </IonList>
        )}
      </>
    );
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Adote um pet</IonTitle>
          {carregando && pets !== null && (
            <IonSpinner slot="end" name="dots" style={{ marginRight: 12 }} aria-label="Atualizando" />
          )}
          {!logado && (
            <IonButtons slot="end">
              <IonButton onClick={() => router.push('/entrar', 'forward', 'push')}>
                <IonIcon icon={logInOutline} slot="start" aria-hidden="true" />
                Entrar
              </IonButton>
            </IonButtons>
          )}
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            value={busca}
            debounce={400}
            placeholder="Buscar por nome ou raça"
            aria-label="Buscar por nome ou raça"
            onIonInput={(e) => mudarFiltro(busca, e.detail.value ?? '', setBusca)}
          />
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
        <div className="conteudo-limitado">
          <div className="filtro-chips" role="group" aria-label="Filtrar por espécie">
            {FILTROS_ESPECIE.map((f) => (
              <IonChip
                key={f.rotulo}
                color={especie === f.valor ? 'primary' : 'medium'}
                outline={especie !== f.valor}
                onClick={() => mudarFiltro(especie, f.valor, setEspecie)}
                aria-pressed={especie === f.valor}
              >
                <IonLabel>{f.rotulo}</IonLabel>
              </IonChip>
            ))}
          </div>
          {conteudo()}
        </div>
      </IonContent>
    </IonPage>
  );
}
