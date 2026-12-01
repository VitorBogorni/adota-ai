// Tela 4: endereço da API e teste de conexão (GET /health).
// Necessária no celular de verdade: o app precisa saber onde a API está rodando.

import { Capacitor } from '@capacitor/core';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { alertCircleOutline, checkmarkCircleOutline, refreshOutline, saveOutline, wifiOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';

import { avisar } from '../components/avisos';
import { validarUrlServidor } from '../domain/validacao-pet';
import { obterUrlServidor, restaurarUrlPadrao, salvarUrlServidor, urlPadrao } from '../services/config-servidor';
import { ErroApi } from '../services/http';
import { verificarServidor } from '../services/pets-service';

type Resultado = { tipo: 'ok' | 'erro'; texto: string } | null;

export default function ServidorPage(): React.JSX.Element {
  const [url, setUrl] = useState('');
  const [salva, setSalva] = useState('');
  const [tocado, setTocado] = useState(false);
  const [testando, setTestando] = useState(false);
  const [resultado, setResultado] = useState<Resultado>(null);

  useEffect(() => {
    void obterUrlServidor().then((u) => {
      setUrl(u);
      setSalva(u);
    });
  }, []);

  const erroUrl = tocado ? validarUrlServidor(url) : undefined;

  async function testar(endereco: string) {
    setResultado(null);
    setTestando(true);
    const inicio = performance.now();
    try {
      const saude = await verificarServidor(endereco.trim().replace(/\/+$/, ''));
      const ms = Math.round(performance.now() - inicio);
      setResultado({
        tipo: 'ok',
        texto: `Conectado! O servidor respondeu em ${ms} ms e tem ${saude.pets} pets cadastrados.`,
      });
    } catch (e) {
      const msg = e instanceof ErroApi ? e.message : 'Falha inesperada.';
      setResultado({ tipo: 'erro', texto: `Não conectou. ${msg}` });
    } finally {
      setTestando(false);
    }
  }

  async function salvar() {
    setTocado(true);
    if (validarUrlServidor(url)) return;
    const nova = await salvarUrlServidor(url);
    setUrl(nova);
    setSalva(nova);
    void avisar({ mensagem: 'Endereço salvo.', tipo: 'sucesso' });
    await testar(nova);
  }

  async function usarPadrao() {
    const padrao = await restaurarUrlPadrao();
    setUrl(padrao);
    setSalva(padrao);
    setTocado(false);
    setResultado(null);
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Servidor</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <div className="conteudo-limitado">
          <p>Endereço da API REST que guarda os pets. Fica salvo neste aparelho.</p>

          <IonInput
            className={erroUrl ? 'campo ion-invalid ion-touched' : 'campo'}
            label="Endereço da API *"
            labelPlacement="stacked"
            fill="outline"
            type="url"
            inputmode="url"
            autocapitalize="off"
            placeholder="http://192.168.0.10:3333"
            value={url}
            errorText={erroUrl}
            helperText={`${url.trim().replace(/\/+$/, '') === salva ? 'Em uso.' : 'Ainda não salvo.'} Padrão: ${urlPadrao()}`}
            onIonInput={(e) => {
              setUrl(e.detail.value ?? '');
              setResultado(null);
            }}
            onIonBlur={() => setTocado(true)}
          />

          <IonButton expand="block" onClick={() => void salvar()} disabled={testando}>
            <IonIcon icon={saveOutline} slot="start" aria-hidden="true" />
            Salvar e testar
          </IonButton>
          <IonButton
            expand="block"
            fill="outline"
            onClick={() => {
              setTocado(true);
              if (!validarUrlServidor(url)) void testar(url);
            }}
            disabled={testando}
          >
            {testando ? (
              <IonSpinner name="crescent" slot="start" />
            ) : (
              <IonIcon icon={wifiOutline} slot="start" aria-hidden="true" />
            )}
            {testando ? 'Testando…' : 'Só testar a conexão'}
          </IonButton>
          <IonButton expand="block" fill="clear" color="medium" onClick={() => void usarPadrao()} disabled={testando}>
            <IonIcon icon={refreshOutline} slot="start" aria-hidden="true" />
            Usar o endereço padrão
          </IonButton>

          {resultado && (
            <IonCard color={resultado.tipo === 'ok' ? 'success' : 'danger'} className="resultado-teste" role="status">
              <IonCardContent>
                <IonIcon
                  icon={resultado.tipo === 'ok' ? checkmarkCircleOutline : alertCircleOutline}
                  aria-hidden="true"
                />{' '}
                {resultado.texto}
              </IonCardContent>
            </IonCard>
          )}

          <IonList inset className="dica-servidor" style={{ marginInline: 0, marginTop: 24 }}>
            <IonListHeader>
              <IonLabel>Qual endereço usar?</IonLabel>
            </IonListHeader>
            <IonItem>
              <IonLabel className="ion-text-wrap">
                <h3>No navegador do computador</h3>
                <p>
                  <code>http://localhost:3333</code>
                </p>
              </IonLabel>
            </IonItem>
            <IonItem>
              <IonLabel className="ion-text-wrap">
                <h3>No emulador Android</h3>
                <p>
                  <code>http://10.0.2.2:3333</code> (o computador visto de dentro do emulador)
                </p>
              </IonLabel>
            </IonItem>
            <IonItem>
              <IonLabel className="ion-text-wrap">
                <h3>No celular</h3>
                <p>
                  O IP do computador na mesma rede Wi-Fi (a API mostra ao iniciar), ou o endereço https do túnel do
                  Cloudflare.
                </p>
              </IonLabel>
            </IonItem>
          </IonList>

          <IonList inset style={{ marginInline: 0 }}>
            <IonListHeader>
              <IonLabel>Sobre o app</IonLabel>
            </IonListHeader>
            <IonItem>
              <IonLabel>Versão</IonLabel>
              <IonLabel slot="end">1.0.0</IonLabel>
            </IonItem>
            <IonItem>
              <IonLabel>Rodando em</IonLabel>
              <IonLabel slot="end">
                {Capacitor.getPlatform() === 'web' ? 'Navegador' : Capacitor.getPlatform()}
              </IonLabel>
            </IonItem>
          </IonList>
        </div>
      </IonContent>
    </IonPage>
  );
}
