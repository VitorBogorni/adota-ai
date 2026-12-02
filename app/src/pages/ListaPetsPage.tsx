// Tela 1: lista de pets, com busca, filtro por status e por espécie.
// GET /pets a cada mudança de filtro; puxar para baixo recarrega.
// No topo, os cadastros que ainda estão na fila de envio.

import {
  IonButton,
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
  IonSegment,
  IonSegmentButton,
  IonSkeletonText,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';
import { alertCircleOutline, refreshOutline, searchOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';

import EstadoErro from '../components/EstadoErro';
import FilaPendente from '../components/FilaPendente';
import PetItem from '../components/PetItem';
import type { Especie, Pet, StatusPet } from '../domain/pet';
import { useAoVoltarParaTela } from '../hooks/use-ao-voltar-para-tela';
import { useFila } from '../hooks/use-fila';
import { useSessao } from '../hooks/use-sessao';
import { ErroApi } from '../services/http';
import { listarPets } from '../services/pets-service';

const FILTROS_ESPECIE: { valor: Especie | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Todas as espécies' },
  { valor: 'cachorro', rotulo: 'Cães' },
  { valor: 'gato', rotulo: 'Gatos' },
  { valor: 'outro', rotulo: 'Outros' },
];

function horaCurta(data: Date): string {
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function ListaPetsPage(): React.JSX.Element {
  const router = useIonRouter();
  // Administrador vê os pets de todas as contas, com o nome de quem cadastrou.
  const admin = useSessao().usuario?.papel === 'admin';
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState<StatusPet | ''>('');
  const [especie, setEspecie] = useState<Especie | ''>('');

  const [pets, setPets] = useState<Pet[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  // Filtros com que a lista na tela foi carregada (podem ser outros se a última busca falhou).
  const [filtrosDaLista, setFiltrosDaLista] = useState('');
  const filtrosAtuais = JSON.stringify({ busca: busca.trim(), status, especie });

  // Muda a cada "recarregar" pedido pelo usuário; o efeito abaixo busca de novo.
  const [versao, setVersao] = useState(0);
  // Quem puxou a lista para baixo espera o fim da busca para fechar a animação.
  const refresher = useRef<HTMLIonRefresherElement | null>(null);

  // GET /pets sempre que um filtro (ou a versão) muda.
  useEffect(() => {
    // Se o usuário digita rápido, a resposta de uma busca antiga é descartada.
    let atual = true;
    const terminar = () => {
      setCarregando(false);
      void refresher.current?.complete();
      refresher.current = null;
    };
    listarPets({ busca, status, especie }).then(
      (lista) => {
        if (!atual) return;
        setPets(lista);
        setFiltrosDaLista(JSON.stringify({ busca: busca.trim(), status, especie }));
        setErro(null);
        setAtualizadoEm(new Date());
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
  }, [busca, status, especie, versao]);

  /** Recarregar pedido pelo usuário (botão, puxar a lista, voltar para a tela). */
  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  useAoVoltarParaTela(carregar);
  // Quando um cadastro da fila chega ao servidor, a lista busca de novo para mostrá-lo.
  const fila = useFila(carregar);

  function mudarFiltro<T>(atual: T, novo: T, aplicar: (valor: T) => void) {
    if (atual === novo) return;
    setCarregando(true);
    aplicar(novo);
  }

  const filtrando = busca.trim() !== '' || status !== '' || especie !== '';
  const listaComOutrosFiltros = pets !== null && filtrosDaLista !== filtrosAtuais;

  function limparFiltros() {
    if (!filtrando) return;
    setCarregando(true);
    setBusca('');
    setStatus('');
    setEspecie('');
  }

  function conteudo() {
    if (pets === null && carregando) {
      return (
        <IonList aria-busy="true" aria-label="Carregando pets">
          {[1, 2, 3, 4, 5].map((n) => (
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
                {erro.message} Você está vendo a lista carregada às {atualizadoEm ? horaCurta(atualizadoEm) : '--:--'}
                {listaComOutrosFiltros ? ', sem os filtros novos.' : '.'}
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
          {pets.length === 1 ? '1 pet' : `${pets.length} pets`}
          {listaComOutrosFiltros ? ' (resultado anterior)' : filtrando ? ' com esses filtros' : ''}
        </div>

        {pets.length === 0 ? (
          <div className="estado">
            <IonIcon icon={searchOutline} aria-hidden="true" />
            <h2>{filtrando ? 'Nenhum pet encontrado' : 'Nenhum pet cadastrado ainda'}</h2>
            <p>
              {filtrando
                ? 'Tente outro nome ou limpe os filtros.'
                : 'Você ainda não cadastrou nenhum pet. Comece pela aba Cadastrar.'}
            </p>
            {!filtrando && (
              <IonButton onClick={() => router.push('/novo', 'root', 'replace')}>Cadastrar o primeiro pet</IonButton>
            )}
            {filtrando && <IonButton onClick={limparFiltros}>Limpar filtros</IonButton>}
          </div>
        ) : (
          <IonList>
            {pets.map((pet) => (
              <PetItem key={pet.id} pet={pet} mostrarDono={admin} onAbrir={() => router.push(`/pets/${pet.id}`)} />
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
          <IonTitle>{admin ? 'Todos os pets' : 'Meus pets'}</IonTitle>
          {carregando && pets !== null && (
            <IonSpinner slot="end" name="dots" style={{ marginRight: 12 }} aria-label="Atualizando" />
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
        <IonToolbar>
          <IonSegment
            value={status || 'todos'}
            onIonChange={(e) =>
              mudarFiltro(status, e.detail.value === 'todos' ? '' : (e.detail.value as StatusPet), setStatus)
            }
            aria-label="Filtrar por situação"
          >
            <IonSegmentButton value="todos">
              <IonLabel>Todos</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="disponivel">
              <IonLabel>Disponíveis</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="adotado">
              <IonLabel>Adotados</IonLabel>
            </IonSegmentButton>
          </IonSegment>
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
          <FilaPendente itens={fila} />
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
