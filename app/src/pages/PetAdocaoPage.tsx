// Detalhe de um pet do catálogo. Aberto: qualquer um vê. "Quero adotar" pede login:
// sem conta, a pessoa vai para o Entrar (ou Criar conta) e volta para este pet.
// Com login, POST /adocao/:id/interesse: o pedido chega para quem cuida do pet e a
// pessoa recebe o contato (ligar ou WhatsApp).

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
  useIonRouter,
} from '@ionic/react';
import { callOutline, checkmarkCircle, heart, logoWhatsapp, pawOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { vibrarErro, vibrarSucesso } from '../adapters/vibracao';
import EstadoErro from '../components/EstadoErro';
import FotoPet from '../components/FotoPet';
import { avisar } from '../components/avisos';
import { dataBr, formatarTelefone, idadeTexto } from '../domain/formatacao';
import type { PetAdocao } from '../domain/pet';
import { ESPECIES, PORTES, SEXOS } from '../domain/pet';
import { idDaRota } from '../domain/rotas';
import { useAoVoltarParaTela } from '../hooks/use-ao-voltar-para-tela';
import { guardarDestino, useSessao } from '../hooks/use-sessao';
import { buscarParaAdocao, quererAdotar } from '../services/adocao-service';
import { ErroApi } from '../services/http';

function comoErroApi(e: unknown): ErroApi {
  return e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada.');
}

export default function PetAdocaoPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>();
  const idPet = idDaRota(id);
  const router = useIonRouter();
  const logado = useSessao().usuario !== null;

  const [pet, setPet] = useState<PetAdocao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const [versao, setVersao] = useState(0);

  // GET /adocao/:id (com login, a resposta diz se o pet é meu e traz o meu pedido)
  useEffect(() => {
    if (idPet === null) return;
    let atual = true;
    buscarParaAdocao(idPet).then(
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

  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  useAoVoltarParaTela(carregar);

  async function pedirAdocao() {
    if (!pet) return;
    if (!logado) {
      // Depois de entrar (ou criar a conta), o app volta para este pet.
      guardarDestino(`/adotar/${pet.id}`);
      router.push('/entrar', 'forward', 'push');
      return;
    }
    setPedindo(true);
    try {
      const pedido = await quererAdotar(pet.id);
      setPet({ ...pet, pedido });
      vibrarSucesso();
      void avisar({ mensagem: `Pedido enviado! Agora combine com ${pedido.contato.nome}.`, tipo: 'sucesso' });
    } catch (e) {
      const falha = comoErroApi(e);
      if (falha.tipo === 'nao-encontrado') {
        setErro(falha);
      } else if (falha.tipo !== 'sem-sessao') {
        // sem-sessao: o app já voltou para a área sem login e avisou.
        vibrarErro();
        void avisar({
          mensagem: falha.message,
          tipo: 'erro',
          acao: falha.temporario ? { texto: 'Tentar novamente', aoClicar: () => void pedirAdocao() } : undefined,
        });
      }
    } finally {
      setPedindo(false);
    }
  }

  function acaoDeAdocao(p: PetAdocao) {
    if (p.meu) {
      return (
        <IonCard className="cartao-adocao" style={{ marginInline: 0 }}>
          <IonCardContent>
            <p>
              <strong>Este pet foi cadastrado por você.</strong> Os pedidos de adoção aparecem no cadastro dele.
            </p>
            <IonButton expand="block" fill="outline" onClick={() => router.push(`/pets/${p.id}`, 'root', 'replace')}>
              <IonIcon icon={pawOutline} slot="start" aria-hidden="true" />
              Ver o cadastro e os pedidos
            </IonButton>
          </IonCardContent>
        </IonCard>
      );
    }
    if (p.pedido) {
      const { contato } = p.pedido;
      return (
        <IonCard className="cartao-adocao cartao-adocao--feito" style={{ marginInline: 0 }} data-testid="pedido-feito">
          <IonCardContent>
            <p role="status">
              <IonIcon icon={checkmarkCircle} color="success" aria-hidden="true" />{' '}
              <strong>Pedido enviado em {dataBr(p.pedido.criadoEm)}.</strong> Combine a adoção com {contato.nome}:
            </p>
            <IonList lines="none">
              <IonItem href={`tel:${contato.telefone}`} detail={false}>
                <IonIcon icon={callOutline} slot="start" aria-hidden="true" />
                <IonLabel>Ligar para {formatarTelefone(contato.telefone)}</IonLabel>
              </IonItem>
              <IonItem href={`https://wa.me/55${contato.telefone}`} target="_blank" detail={false}>
                <IonIcon icon={logoWhatsapp} slot="start" aria-hidden="true" />
                <IonLabel>Conversar pelo WhatsApp</IonLabel>
              </IonItem>
            </IonList>
          </IonCardContent>
        </IonCard>
      );
    }
    return (
      <div className="acoes">
        <IonButton expand="block" size="large" color="success" onClick={() => void pedirAdocao()} disabled={pedindo}>
          {pedindo ? (
            <IonSpinner name="crescent" slot="start" />
          ) : (
            <IonIcon icon={heart} slot="start" aria-hidden="true" />
          )}
          {pedindo ? 'Enviando…' : 'Quero adotar'}
        </IonButton>
        {!logado && <p className="nota-acesso">Para adotar, entre ou crie sua conta grátis.</p>}
      </div>
    );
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
        </div>
      );
    }
    if (erro?.tipo === 'nao-encontrado') {
      return (
        <EstadoErro
          titulo="Este pet não está mais disponível"
          mensagem="Ele pode ter sido adotado. Veja os outros pets esperando um lar."
        />
      );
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

    return (
      <>
        <FotoPet nome={pet.nome} src={pet.fotoUrl} tamanho="grande" />
        <div className="detalhe-cabecalho">
          <h1>{pet.nome}</h1>
          <div className="detalhe-badges">
            <IonBadge color="success">Disponível</IonBadge>
            <IonBadge color="secondary">{ESPECIES[pet.especie]}</IonBadge>
            <IonBadge color="secondary">{SEXOS[pet.sexo]}</IonBadge>
            <IonBadge color="secondary">Porte {PORTES[pet.porte].toLowerCase()}</IonBadge>
          </div>
        </div>

        {acaoDeAdocao(pet)}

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
            <IonLabel>Vacinado</IonLabel>
            <IonLabel slot="end">{pet.vacinado ? 'Sim' : 'Não'}</IonLabel>
          </IonItem>
          <IonItem>
            <IonLabel>Castrado</IonLabel>
            <IonLabel slot="end">{pet.castrado ? 'Sim' : 'Não'}</IonLabel>
          </IonItem>
          {pet.donoNome !== null && (
            <IonItem>
              <IonLabel>Quem cuida</IonLabel>
              <IonLabel slot="end">{pet.donoNome}</IonLabel>
            </IonItem>
          )}
        </IonList>

        <IonListHeader style={{ paddingInlineStart: 0 }}>
          <IonLabel>Sobre {pet.nome}</IonLabel>
        </IonListHeader>
        <p className="descricao-pet">{pet.descricao}</p>
      </>
    );
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/adotar" text="Voltar" />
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
