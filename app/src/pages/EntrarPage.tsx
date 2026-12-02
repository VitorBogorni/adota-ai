// Tela de login. Quem ainda não tem conta (quem quer adotar, ONG ou protetor) cria em
// "Criar conta". Quem veio do "Quero adotar" volta para o pet depois de entrar.

import { IonButton, IonContent, IonIcon, IonInput, IonPage, IonSpinner, useIonRouter } from '@ionic/react';
import { heartOutline, logInOutline, paw, personAddOutline } from 'ionicons/icons';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';

import { vibrarErro } from '../adapters/vibracao';
import CampoSenha from '../components/CampoSenha';
import type { CampoEntrada, Erros } from '../domain/conta';
import { validarEntrada } from '../domain/conta';
import { iniciarSessao, veioParaAdotar } from '../hooks/use-sessao';
import { entrar } from '../services/conta-service';
import { ErroApi } from '../services/http';

export default function EntrarPage(): React.JSX.Element {
  const router = useIonRouter();
  const [paraAdotar] = useState(veioParaAdotar);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Erros<CampoEntrada>>({});
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviandoAgora = useRef(false);
  const campoSenha = useRef<HTMLIonInputElement>(null);
  const campoEmail = useRef<HTMLIonInputElement>(null);

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviandoAgora.current) return;
    setMensagem('');
    const novos = validarEntrada(email, senha);
    setErros(novos);
    if (novos.email || novos.senha) {
      vibrarErro();
      void (novos.email ? campoEmail : campoSenha).current?.setFocus();
      return;
    }

    enviandoAgora.current = true;
    setEnviando(true);
    try {
      await iniciarSessao(await entrar(email, senha));
      // A área logada assume a tela; nada mais a fazer aqui.
    } catch (erro) {
      const falha = erro instanceof ErroApi ? erro : new ErroApi('sem-conexao', 'Falha inesperada.');
      vibrarErro();
      setMensagem(falha.message);
      if (falha.tipo === 'sem-sessao') {
        // Senha errada: limpa só a senha e volta para ela.
        setSenha('');
        void campoSenha.current?.setFocus();
      }
      enviandoAgora.current = false;
      setEnviando(false);
    }
  }

  function classe(campo: CampoEntrada) {
    return erros[campo] ? 'campo ion-invalid ion-touched' : 'campo';
  }

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div className="conteudo-limitado tela-acesso">
          <header className="marca">
            <div className="marca__logo" aria-hidden="true">
              <IonIcon icon={paw} />
            </div>
            <h1>Adota Aí</h1>
            <p>
              {paraAdotar
                ? 'Para adotar, entre na sua conta ou crie uma grátis.'
                : 'Adote um pet ou cadastre os seus resgatados.'}
            </p>
          </header>

          <form onSubmit={(e) => void aoEnviar(e)} noValidate>
            <IonInput
              ref={campoEmail}
              id="campo-email"
              className={classe('email')}
              label="E-mail"
              labelPlacement="stacked"
              fill="outline"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="ong@exemplo.com.br"
              value={email}
              errorText={erros.email}
              disabled={enviando}
              onIonInput={(e) => {
                setEmail(e.detail.value ?? '');
                setErros((x) => ({ ...x, email: undefined }));
              }}
            />
            <CampoSenha
              ref={campoSenha}
              id="campo-senha"
              className={classe('senha')}
              label="Senha"
              labelPlacement="stacked"
              fill="outline"
              autocomplete="current-password"
              value={senha}
              errorText={erros.senha}
              disabled={enviando}
              onIonInput={(e) => {
                setSenha(e.detail.value ?? '');
                setErros((x) => ({ ...x, senha: undefined }));
              }}
            />

            <IonButton type="submit" expand="block" size="large" disabled={enviando} className="botao-principal">
              {enviando ? (
                <IonSpinner name="crescent" slot="start" />
              ) : (
                <IonIcon icon={logInOutline} slot="start" aria-hidden="true" />
              )}
              {enviando ? 'Entrando…' : 'Entrar'}
            </IonButton>

            <p
              role="status"
              aria-live="polite"
              className={`status-envio ${mensagem ? 'status-envio--erro' : ''}`}
              data-testid="status-login"
            >
              {mensagem}
            </p>
          </form>

          <div className="separador-acesso">
            <span>Ainda não tem conta?</span>
          </div>
          <IonButton
            expand="block"
            fill="outline"
            disabled={enviando}
            onClick={() => router.push('/criar-conta', 'forward', 'push')}
          >
            <IonIcon icon={personAddOutline} slot="start" aria-hidden="true" />
            Criar conta grátis
          </IonButton>
          <p className="nota-acesso">Para quem quer adotar, ONGs e protetores independentes.</p>
          <IonButton
            expand="block"
            fill="clear"
            disabled={enviando}
            onClick={() => (router.canGoBack() ? router.goBack() : router.push('/adotar', 'root', 'replace'))}
          >
            <IonIcon icon={heartOutline} slot="start" aria-hidden="true" />
            Ver os pets para adoção
          </IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
}
