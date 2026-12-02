// Cadastro de cliente: a ONG ou o protetor cria a conta e já entra no app.

import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { checkmarkCircleOutline } from 'ionicons/icons';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';

import { vibrarErro, vibrarSucesso } from '../adapters/vibracao';
import CampoSenha from '../components/CampoSenha';
import { avisar } from '../components/avisos';
import type { CampoConta, Erros, FormConta } from '../domain/conta';
import { ORDEM_CAMPOS_CONTA, SENHA_MIN, contaParaEnvio, validarNovaConta } from '../domain/conta';
import { formatarTelefone } from '../domain/formatacao';
import { iniciarSessao } from '../hooks/use-sessao';
import { criarConta } from '../services/conta-service';
import { ErroApi } from '../services/http';

const VAZIO: FormConta = { nome: '', email: '', telefone: '', senha: '', confirmacao: '' };

export default function CriarContaPage(): React.JSX.Element {
  const [form, setForm] = useState<FormConta>(VAZIO);
  const [erros, setErros] = useState<Erros<CampoConta>>({});
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviandoAgora = useRef(false);

  function alterar(campo: CampoConta, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((x) => ({ ...x, [campo]: undefined }));
  }

  function focar(campo: CampoConta) {
    const el = document.getElementById(`conta-${campo}`) as HTMLIonInputElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    void el?.setFocus();
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviandoAgora.current) return;
    setMensagem('');
    const novos = validarNovaConta(form);
    setErros(novos);
    const comErro = ORDEM_CAMPOS_CONTA.filter((c) => novos[c]);
    if (comErro.length) {
      vibrarErro();
      setMensagem(
        comErro.length === 1 ? 'Corrija o campo destacado.' : `Corrija os ${comErro.length} campos destacados.`,
      );
      focar(comErro[0]);
      return;
    }

    enviandoAgora.current = true;
    setEnviando(true);
    try {
      const sessao = await criarConta(contaParaEnvio(form));
      vibrarSucesso();
      await iniciarSessao(sessao);
      // Depois que as abas aparecem, para o aviso ficar acima delas (e não por cima).
      window.setTimeout(() => {
        void avisar({ tipo: 'sucesso', mensagem: `Conta criada! Bem-vindo(a), ${sessao.usuario.nome}.` });
      }, 400);
    } catch (erro) {
      const falha = erro instanceof ErroApi ? erro : new ErroApi('sem-conexao', 'Falha inesperada.');
      vibrarErro();
      const doServidor = falha.erros as Erros<CampoConta>;
      if (Object.keys(doServidor).length) {
        setErros(doServidor);
        const primeiro = ORDEM_CAMPOS_CONTA.find((c) => doServidor[c]);
        if (primeiro) focar(primeiro);
      }
      setMensagem(`Conta não criada. ${doServidor.email ?? falha.message}`);
      enviandoAgora.current = false;
      setEnviando(false);
    }
  }

  function classe(campo: CampoConta) {
    return erros[campo] ? 'campo ion-invalid ion-touched' : 'campo';
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/entrar" text="Voltar" />
          </IonButtons>
          <IonTitle>Criar conta</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <div className="conteudo-limitado">
          <p className="intro-acesso">
            Crie a conta da sua ONG ou a sua, se você é protetor(a) independente. É grátis.
          </p>
          <form onSubmit={(e) => void aoEnviar(e)} noValidate>
            <IonInput
              id="conta-nome"
              className={classe('nome')}
              label="Nome da ONG ou seu nome *"
              labelPlacement="stacked"
              fill="outline"
              autocomplete="organization"
              autocapitalize="words"
              maxlength={60}
              value={form.nome}
              errorText={erros.nome}
              disabled={enviando}
              onIonInput={(e) => alterar('nome', e.detail.value ?? '')}
            />
            <IonInput
              id="conta-email"
              className={classe('email')}
              label="E-mail *"
              labelPlacement="stacked"
              fill="outline"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="ong@exemplo.com.br"
              value={form.email}
              errorText={erros.email}
              disabled={enviando}
              onIonInput={(e) => alterar('email', e.detail.value ?? '')}
            />
            <IonInput
              id="conta-telefone"
              className={classe('telefone')}
              label="Telefone *"
              labelPlacement="stacked"
              fill="outline"
              type="tel"
              inputmode="tel"
              autocomplete="tel"
              placeholder="(51) 99999-1234"
              maxlength={15}
              value={form.telefone}
              errorText={erros.telefone}
              disabled={enviando}
              onIonInput={(e) => {
                const formatado = formatarTelefone(e.detail.value ?? '');
                (e.target as HTMLIonInputElement).value = formatado;
                alterar('telefone', formatado);
              }}
            />
            <CampoSenha
              id="conta-senha"
              className={classe('senha')}
              label="Senha *"
              labelPlacement="stacked"
              fill="outline"
              autocomplete="new-password"
              helperText={`Pelo menos ${SENHA_MIN} caracteres, com letras e números.`}
              value={form.senha}
              errorText={erros.senha}
              disabled={enviando}
              onIonInput={(e) => alterar('senha', e.detail.value ?? '')}
            />
            <CampoSenha
              id="conta-confirmacao"
              className={classe('confirmacao')}
              label="Repita a senha *"
              labelPlacement="stacked"
              fill="outline"
              autocomplete="new-password"
              value={form.confirmacao}
              errorText={erros.confirmacao}
              disabled={enviando}
              onIonInput={(e) => alterar('confirmacao', e.detail.value ?? '')}
            />

            <IonButton type="submit" expand="block" size="large" disabled={enviando} className="botao-principal">
              {enviando ? (
                <IonSpinner name="crescent" slot="start" />
              ) : (
                <IonIcon icon={checkmarkCircleOutline} slot="start" aria-hidden="true" />
              )}
              {enviando ? 'Criando a conta…' : 'Criar conta'}
            </IonButton>
            <p
              role="status"
              aria-live="polite"
              className={`status-envio ${mensagem ? 'status-envio--erro' : ''}`}
              data-testid="status-conta"
            >
              {mensagem}
            </p>
          </form>
        </div>
      </IonContent>
    </IonPage>
  );
}
