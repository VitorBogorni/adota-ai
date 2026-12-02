// Tela 2: detalhe do pet. GET /pets/:id; marcar adotado (PATCH, com confirmação);
// excluir (DELETE, com confirmação); editar abre o formulário (PUT).
// Mostra também quem pediu para adotar pelo catálogo (GET /pets/:id/interesses).

import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonLoading,
  useIonRouter,
} from '@ionic/react';
import { arrowUndoOutline, callOutline, createOutline, heartOutline, trashOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { vibrarErro, vibrarSucesso } from '../adapters/vibracao';
import EstadoErro from '../components/EstadoErro';
import FotoPet from '../components/FotoPet';
import { avisar } from '../components/avisos';
import { dataBr, formatarTelefone, idadeTexto } from '../domain/formatacao';
import type { Interessado, Pet, StatusPet } from '../domain/pet';
import { ESPECIES, PORTES, SEXOS, STATUS } from '../domain/pet';
import { idDaRota } from '../domain/rotas';
import { useAoVoltarParaTela } from '../hooks/use-ao-voltar-para-tela';
import { useSessao } from '../hooks/use-sessao';
import { listarInteressados } from '../services/adocao-service';
import { ErroApi } from '../services/http';
import { alterarStatus, buscarPet, excluirPet } from '../services/pets-service';

function comoErroApi(e: unknown): ErroApi {
  return e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada.');
}

export default function DetalhePetPage(): React.JSX.Element {
  // A tela se basta com o ID da URL: link direto, notificação ou "recarregar" abrem o pet
  // buscando na API, sem depender do objeto que a lista tinha na memória.
  const { id } = useParams<{ id: string }>();
  const idPet = idDaRota(id);
  const router = useIonRouter();
  const admin = useSessao().usuario?.papel === 'admin';
  const [mostrarAlerta] = useIonAlert();
  const [mostrarCarregando, esconderCarregando] = useIonLoading();

  const [pet, setPet] = useState<Pet | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const [mudandoStatus, setMudandoStatus] = useState(false);
  // null = ainda não carregou (ou falhou: a seção simplesmente não aparece).
  const [interessados, setInteressados] = useState<Interessado[] | null>(null);

  // Muda a cada "recarregar" pedido pelo usuário; o efeito abaixo busca de novo.
  const [versao, setVersao] = useState(0);

  // GET /pets/:id/interesses: quem pediu para adotar pelo catálogo.
  useEffect(() => {
    if (idPet === null) return;
    let atual = true;
    listarInteressados(idPet).then(
      (lista) => {
        if (atual) setInteressados(lista);
      },
      () => undefined,
    );
    return () => {
      atual = false;
    };
  }, [idPet, versao]);

  // GET /pets/:id
  useEffect(() => {
    if (idPet === null) return; // endereço inválido: a tela mostra "não encontrado"
    let atual = true;
    buscarPet(idPet).then(
      (encontrado) => {
        if (!atual) return;
        setPet(encontrado);
        setErro(null);
        setCarregando(false);
      },
      (e: unknown) => {
        if (!atual) return;
        setErro(comoErroApi(e));
        setCarregando(false);
      },
    );
    return () => {
      atual = false;
    };
  }, [idPet, versao]);

  /** Recarregar pedido pelo usuário (Tentar novamente, voltar para a tela). */
  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  useAoVoltarParaTela(carregar);

  function voltarParaLista() {
    if (router.canGoBack()) router.goBack();
    else router.push('/pets', 'root', 'replace');
  }

  function avisarFalha(e: ErroApi, tentarDeNovo: () => void) {
    vibrarErro();
    void avisar({
      mensagem: e.message,
      tipo: 'erro',
      acao: e.temporario ? { texto: 'Tentar novamente', aoClicar: tentarDeNovo } : undefined,
    });
  }

  async function mudarStatus(novo: StatusPet) {
    if (!pet) return;
    setMudandoStatus(true);
    try {
      const atualizado = await alterarStatus(pet.id, novo);
      setPet(atualizado);
      vibrarSucesso();
      void avisar({
        mensagem:
          novo === 'adotado' ? `${pet.nome} foi adotado! 🎉` : `${pet.nome} está disponível para adoção de novo.`,
        tipo: 'sucesso',
      });
    } catch (e) {
      const falha = comoErroApi(e);
      if (falha.tipo === 'nao-encontrado') setErro(falha);
      else avisarFalha(falha, () => void mudarStatus(novo));
    } finally {
      setMudandoStatus(false);
    }
  }

  function confirmarStatus() {
    if (!pet) return;
    const novo: StatusPet = pet.status === 'disponivel' ? 'adotado' : 'disponivel';
    void mostrarAlerta({
      header: novo === 'adotado' ? `Confirmar a adoção de ${pet.nome}?` : `${pet.nome} volta para adoção?`,
      message:
        novo === 'adotado'
          ? 'O pet sai da lista de disponíveis e passa a aparecer em "Adotados".'
          : 'O pet volta a aparecer na lista de disponíveis.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Confirmar', role: 'confirm', handler: () => void mudarStatus(novo) },
      ],
    });
  }

  async function excluir() {
    if (!pet) return;
    await mostrarCarregando({ message: `Excluindo ${pet.nome}…` });
    try {
      await excluirPet(pet.id);
      await esconderCarregando();
      vibrarSucesso();
      void avisar({ mensagem: `${pet.nome} foi excluído.`, tipo: 'sucesso' });
      voltarParaLista();
    } catch (e) {
      await esconderCarregando();
      const falha = comoErroApi(e);
      if (falha.tipo === 'nao-encontrado') {
        void avisar({ mensagem: 'Este pet já tinha sido excluído.', tipo: 'info' });
        voltarParaLista();
      } else {
        avisarFalha(falha, () => void excluir());
      }
    }
  }

  function confirmarExclusao() {
    if (!pet) return;
    void mostrarAlerta({
      header: `Excluir ${pet.nome}?`,
      message: 'O cadastro e a foto serão apagados do servidor. Não dá para desfazer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Excluir', role: 'destructive', cssClass: 'alerta-botao-perigo', handler: () => void excluir() },
      ],
    });
  }

  function conteudo() {
    if (idPet === null) {
      return <EstadoErro titulo="Pet não encontrado" mensagem="O endereço não é de um pet válido." />;
    }
    if (!pet && carregando) {
      return (
        <div aria-busy="true" aria-label="Carregando pet">
          <IonSkeletonText animated style={{ width: '100%', height: 260, borderRadius: 14 }} />
          <IonSkeletonText animated style={{ width: '50%', height: 28, marginTop: 16 }} />
          <IonSkeletonText animated style={{ width: '80%' }} />
          <IonSkeletonText animated style={{ width: '70%' }} />
        </div>
      );
    }
    if (erro?.tipo === 'nao-encontrado') {
      return <EstadoErro titulo="Pet não encontrado" mensagem="Ele pode ter sido excluído por outra pessoa." />;
    }
    if (!pet && erro) {
      return (
        <EstadoErro
          titulo="Não foi possível abrir o pet"
          mensagem={erro.message}
          onTentarDeNovo={carregar}
          tentando={carregando}
        />
      );
    }
    if (!pet) return null;

    const disponivel = pet.status === 'disponivel';
    return (
      <>
        {erro && (
          <IonCard color="warning" className="aviso-falha" role="alert" style={{ marginInline: 0 }}>
            <IonCardContent>
              Não foi possível atualizar os dados. {erro.message}
              <div>
                <IonButton fill="solid" color="light" onClick={carregar} disabled={carregando}>
                  Tentar novamente
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>
        )}
        <FotoPet nome={pet.nome} src={pet.fotoUrl} tamanho="grande" />

        <div className="detalhe-cabecalho">
          <h1>{pet.nome}</h1>
          <div className="detalhe-badges">
            <IonBadge color={disponivel ? 'success' : 'medium'}>{STATUS[pet.status]}</IonBadge>
            <IonBadge color="secondary">{ESPECIES[pet.especie]}</IonBadge>
            <IonBadge color="secondary">{SEXOS[pet.sexo]}</IonBadge>
            <IonBadge color="secondary">Porte {PORTES[pet.porte].toLowerCase()}</IonBadge>
          </div>
        </div>

        <IonList inset style={{ marginInline: 0 }}>
          <IonItem>
            <IonLabel>Idade</IonLabel>
            <IonLabel slot="end">{idadeTexto(pet.idadeAnos)}</IonLabel>
          </IonItem>
          <IonItem>
            <IonLabel>Raça</IonLabel>
            <IonLabel slot="end">{pet.raca || 'Não informada'}</IonLabel>
          </IonItem>
          <IonItem>
            <IonLabel>Resgatado em</IonLabel>
            <IonLabel slot="end">{dataBr(pet.dataResgate)}</IonLabel>
          </IonItem>
          <IonItem>
            <IonLabel>Vacinado</IonLabel>
            <IonLabel slot="end">{pet.vacinado ? 'Sim' : 'Não'}</IonLabel>
          </IonItem>
          <IonItem>
            <IonLabel>Castrado</IonLabel>
            <IonLabel slot="end">{pet.castrado ? 'Sim' : 'Não'}</IonLabel>
          </IonItem>
          {admin && pet.donoNome !== null && (
            <IonItem>
              <IonLabel>Cadastrado por</IonLabel>
              <IonLabel slot="end">{pet.donoNome}</IonLabel>
            </IonItem>
          )}
          <IonItem href={`tel:${pet.telefone}`} detail={false}>
            <IonIcon icon={callOutline} slot="start" aria-hidden="true" />
            <IonLabel>
              <p>Contato</p>
              <h3>{formatarTelefone(pet.telefone)}</h3>
            </IonLabel>
            <IonLabel slot="end" color="primary">
              Ligar
            </IonLabel>
          </IonItem>
        </IonList>

        <IonListHeader style={{ paddingInlineStart: 0 }}>
          <IonLabel>Sobre {pet.nome}</IonLabel>
        </IonListHeader>
        <p className="descricao-pet">{pet.descricao}</p>

        {interessados !== null && (disponivel || interessados.length > 0) && (
          <section aria-labelledby="titulo-pedidos" data-testid="pedidos-adocao">
            <IonListHeader style={{ paddingInlineStart: 0 }}>
              <IonLabel id="titulo-pedidos">Pedidos de adoção ({interessados.length})</IonLabel>
            </IonListHeader>
            {interessados.length === 0 ? (
              <p className="nota-pedidos">
                Ninguém pediu ainda. Quem vê {pet.nome} no catálogo pode tocar em “Quero adotar”.
              </p>
            ) : (
              <IonList inset style={{ marginInline: 0 }}>
                {interessados.map((i) => (
                  <IonItem key={`${i.email}-${i.criadoEm}`} href={`tel:${i.telefone}`} detail={false}>
                    <IonIcon icon={callOutline} slot="start" aria-hidden="true" />
                    <IonLabel>
                      <h3>{i.nome}</h3>
                      <p>
                        {formatarTelefone(i.telefone)} · pediu em {dataBr(i.criadoEm)}
                      </p>
                    </IonLabel>
                  </IonItem>
                ))}
              </IonList>
            )}
          </section>
        )}

        <div className="acoes">
          <IonButton
            expand="block"
            size="large"
            color={disponivel ? 'success' : 'medium'}
            fill={disponivel ? 'solid' : 'outline'}
            onClick={confirmarStatus}
            disabled={mudandoStatus}
          >
            {mudandoStatus ? (
              <IonSpinner name="crescent" slot="start" />
            ) : (
              <IonIcon icon={disponivel ? heartOutline : arrowUndoOutline} slot="start" aria-hidden="true" />
            )}
            {mudandoStatus ? 'Salvando…' : disponivel ? 'Marcar como adotado' : 'Voltar para disponível'}
          </IonButton>
          <IonButton expand="block" fill="outline" onClick={() => router.push(`/pets/${pet.id}/editar`)}>
            <IonIcon icon={createOutline} slot="start" aria-hidden="true" />
            Editar cadastro
          </IonButton>
          <IonButton expand="block" fill="clear" color="danger" onClick={confirmarExclusao}>
            <IonIcon icon={trashOutline} slot="start" aria-hidden="true" />
            Excluir cadastro
          </IonButton>
        </div>
      </>
    );
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/pets" text="Voltar" />
          </IonButtons>
          <IonTitle>{pet?.nome ?? 'Pet'}</IonTitle>
          {carregando && pet && (
            <IonSpinner slot="end" name="dots" style={{ marginRight: 12 }} aria-label="Atualizando" />
          )}
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <div className="conteudo-limitado">{conteudo()}</div>
      </IonContent>
    </IonPage>
  );
}
