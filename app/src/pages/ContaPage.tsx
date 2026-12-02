// Aba "Conta": quem está logado, trocar a senha e sair.

import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { callOutline, keyOutline, logOutOutline, mailOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';

import { vibrarErro, vibrarSucesso } from '../adapters/vibracao';
import CampoSenha from '../components/CampoSenha';
import { avisar } from '../components/avisos';
import type { CampoTrocaSenha, Erros } from '../domain/conta';
import { SENHA_MIN, iniciais, validarTrocaSenha } from '../domain/conta';
import { dataBr, formatarTelefone } from '../domain/formatacao';
import { useFila } from '../hooks/use-fila';
import { useSessao } from '../hooks/use-sessao';
import { sair, trocarSenha } from '../services/conta-service';
import { ErroApi } from '../services/http';

const ORDEM: CampoTrocaSenha[] = ['senhaAtual', 'novaSenha', 'confirmacao'];

function TrocarSenha({ aoFechar }: { aoFechar: () => void }): React.JSX.Element {
  const [valores, setValores] = useState<Record<CampoTrocaSenha, string>>({
    senhaAtual: '',
    novaSenha: '',
    confirmacao: '',
  });
  const [erros, setErros] = useState<Erros<CampoTrocaSenha>>({});
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviandoAgora = useRef(false);

  function alterar(campo: CampoTrocaSenha, valor: string) {
    setValores((v) => ({ ...v, [campo]: valor }));
    setErros((x) => ({ ...x, [campo]: undefined }));
  }

  function focar(campo: CampoTrocaSenha) {
    void (document.getElementById(`senha-${campo}`) as HTMLIonInputElement | null)?.setFocus();
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviandoAgora.current) return;
    setMensagem('');
    const novos = validarTrocaSenha(valores.senhaAtual, valores.novaSenha, valores.confirmacao);
    setErros(novos);
    const primeiro = ORDEM.find((c) => novos[c]);
    if (primeiro) {
      vibrarErro();
      focar(primeiro);
      return;
    }
    enviandoAgora.current = true;
    setEnviando(true);
    try {
      await trocarSenha(valores.senhaAtual, valores.novaSenha);
      vibrarSucesso();
      void avisar({ tipo: 'sucesso', mensagem: 'Senha trocada. Os outros aparelhos vão pedir login de novo.' });
      aoFechar();
    } catch (erro) {
      const falha = erro instanceof ErroApi ? erro : new ErroApi('sem-conexao', 'Falha inesperada.');
      vibrarErro();
      const doServidor = falha.erros as Erros<CampoTrocaSenha>;
      setErros(doServidor);
      setMensagem(`Senha não trocada. ${falha.message}`);
      const campo = ORDEM.find((c) => doServidor[c]);
      if (campo) focar(campo);
    } finally {
      enviandoAgora.current = false;
      setEnviando(false);
    }
  }

  const campos: { campo: CampoTrocaSenha; rotulo: string; auto: string; ajuda?: string }[] = [
    { campo: 'senhaAtual', rotulo: 'Senha atual', auto: 'current-password' },
    {
      campo: 'novaSenha',
      rotulo: 'Nova senha',
      auto: 'new-password',
      ajuda: `Pelo menos ${SENHA_MIN} caracteres, com letras e números.`,
    },
    { campo: 'confirmacao', rotulo: 'Repita a nova senha', auto: 'new-password' },
  ];

  return (
    <>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Trocar senha</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={aoFechar} disabled={enviando}>
              Cancelar
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <form onSubmit={(e) => void aoEnviar(e)} noValidate className="conteudo-limitado">
          {campos.map(({ campo, rotulo, auto, ajuda }) => (
            <CampoSenha
              key={campo}
              id={`senha-${campo}`}
              className={erros[campo] ? 'campo ion-invalid ion-touched' : 'campo'}
              label={rotulo}
              labelPlacement="stacked"
              fill="outline"
              autocomplete={auto as 'current-password' | 'new-password'}
              helperText={ajuda}
              value={valores[campo]}
              errorText={erros[campo]}
              disabled={enviando}
              onIonInput={(e) => alterar(campo, e.detail.value ?? '')}
            />
          ))}
          <IonButton type="submit" expand="block" size="large" disabled={enviando} className="botao-principal">
            {enviando ? <IonSpinner name="crescent" slot="start" /> : null}
            {enviando ? 'Salvando…' : 'Salvar nova senha'}
          </IonButton>
          <p role="status" aria-live="polite" className={`status-envio ${mensagem ? 'status-envio--erro' : ''}`}>
            {mensagem}
          </p>
        </form>
      </IonContent>
    </>
  );
}

export default function ContaPage(): React.JSX.Element {
  const { usuario } = useSessao();
  const fila = useFila();
  const [mostrarAlerta] = useIonAlert();
  const [trocando, setTrocando] = useState(false);
  const [saindo, setSaindo] = useState(false);

  if (!usuario) return <IonPage />;
  const admin = usuario.papel === 'admin';
  const pendentes = fila.filter((i) => !i.recusado).length;

  async function confirmarSaida() {
    setSaindo(true);
    try {
      await sair();
    } finally {
      setSaindo(false);
    }
  }

  function pedirSaida() {
    void mostrarAlerta({
      header: 'Sair da conta?',
      message:
        fila.length > 0
          ? `${fila.length === 1 ? 'Um cadastro ainda não foi enviado' : `${fila.length} cadastros ainda não foram enviados`} e ${fila.length === 1 ? 'será apagado' : 'serão apagados'} deste aparelho.`
          : 'Para usar de novo, entre com seu e-mail e senha.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Sair', role: 'destructive', cssClass: 'alerta-botao-perigo', handler: () => void confirmarSaida() },
      ],
    });
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Minha conta</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <div className="conteudo-limitado">
          <div className="perfil">
            <div className="perfil__avatar" aria-hidden="true">
              {iniciais(usuario.nome)}
            </div>
            <div>
              <h1>{usuario.nome}</h1>
              <IonBadge color={admin ? 'tertiary' : 'secondary'}>{admin ? 'Administrador' : 'ONG / protetor'}</IonBadge>
            </div>
          </div>

          <IonList inset style={{ marginInline: 0 }}>
            <IonItem>
              <IonIcon icon={mailOutline} slot="start" aria-hidden="true" />
              <IonLabel>
                <p>E-mail</p>
                <h3>{usuario.email}</h3>
              </IonLabel>
            </IonItem>
            <IonItem>
              <IonIcon icon={callOutline} slot="start" aria-hidden="true" />
              <IonLabel>
                <p>Telefone</p>
                <h3>{formatarTelefone(usuario.telefone)}</h3>
              </IonLabel>
            </IonItem>
            <IonItem>
              <IonIcon icon={shieldCheckmarkOutline} slot="start" aria-hidden="true" />
              <IonLabel>
                <p>Conta criada em</p>
                <h3>{dataBr(usuario.criadoEm)}</h3>
              </IonLabel>
            </IonItem>
          </IonList>

          {pendentes > 0 && (
            <p className="nota-rascunho">
              {pendentes === 1 ? '1 cadastro aguardando' : `${pendentes} cadastros aguardando`} conexão para ser
              enviado. Veja na aba Pets.
            </p>
          )}

          <IonListHeader style={{ paddingInlineStart: 0 }}>
            <IonLabel>Segurança</IonLabel>
          </IonListHeader>
          <div className="acoes">
            <IonButton expand="block" fill="outline" onClick={() => setTrocando(true)}>
              <IonIcon icon={keyOutline} slot="start" aria-hidden="true" />
              Trocar senha
            </IonButton>
            <IonButton expand="block" fill="clear" color="danger" onClick={pedirSaida} disabled={saindo}>
              {saindo ? (
                <IonSpinner name="crescent" slot="start" />
              ) : (
                <IonIcon icon={logOutOutline} slot="start" aria-hidden="true" />
              )}
              {saindo ? 'Saindo…' : 'Sair da conta'}
            </IonButton>
          </div>

          <p className="nota-acesso">Adota Aí · versão {__VERSAO_APP__}</p>
        </div>

        <IonModal isOpen={trocando} onDidDismiss={() => setTrocando(false)}>
          {trocando && <TrocarSenha aoFechar={() => setTrocando(false)} />}
        </IonModal>
      </IonContent>
    </IonPage>
  );
}
