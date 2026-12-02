// Navegação do app.
//
// Sem login: área pública com o catálogo de adoção (Adotar), Entrar e Criar conta. O app
// abre no catálogo. Quem toca em "Quero adotar" ou abre outra tela (ex.: link para
// /pets/42) cai no Entrar e, depois do login, vai para a tela que queria.
// Com login: abas Adotar, Pets (os meus), Cadastrar, Contas (só administrador) e Conta.
// Detalhe e edição ficam na pilha da aba Pets, e cada aba guarda a própria pilha: abrir o
// pet 8, ir para Conta e voltar para Pets mostra o pet 8 de novo.
//
// Cada área tem o próprio roteador (key diferente): ao trocar de área, o roteador novo lê
// a URL do navegador, que iniciarSessao/sair já deixaram no lugar certo.

import {
  IonApp,
  IonBadge,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonSpinner,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { addCircleOutline, heartOutline, paw, peopleOutline, personCircleOutline } from 'ionicons/icons';
import { Navigate, Route, useLocation } from 'react-router-dom';

import AbrirPorLink from './components/AbrirPorLink';
import SessaoProvider from './components/SessaoProvider';
import type { Usuario } from './domain/conta';
import { redirecionamento } from './domain/rotas';
import { useFila } from './hooks/use-fila';
import { guardarDestino, useSessao } from './hooks/use-sessao';
import { useSincronizacaoDaFila } from './hooks/use-sincronizacao';
import AdotarPage from './pages/AdotarPage';
import ContaPage from './pages/ContaPage';
import ContasPage from './pages/ContasPage';
import CriarContaPage from './pages/CriarContaPage';
import DetalhePetPage from './pages/DetalhePetPage';
import EntrarPage from './pages/EntrarPage';
import FormPetPage from './pages/FormPetPage';
import ListaPetsPage from './pages/ListaPetsPage';
import PetAdocaoPage from './pages/PetAdocaoPage';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Modo escuro segue o do aparelho */
import '@ionic/react/css/palettes/dark.system.css';

/* Identidade visual */
import './theme/variables.css';
import './theme/app.css';

setupIonicReact({
  // Navegação acessível: ao abrir uma tela, o foco vai para o título dela (h1) ou para o
  // cabeçalho, e o leitor de tela anuncia onde a pessoa chegou.
  focusManagerPriority: ['heading', 'banner'],
});

// URL que não é de uma tela da área: o redirecionamento acontece aqui, FORA do
// IonRouterOutlet (o porquê está em redirecionamento(), domain/rotas.ts).

function AreaPublica(): React.JSX.Element {
  const { pathname } = useLocation();
  const destino = redirecionamento(pathname, 'publica');
  if (destino !== null) {
    // Tela da conta sem login: depois de entrar, o app volta para ela.
    if (destino === '/entrar') guardarDestino(pathname);
    return <Navigate to={destino} replace />;
  }
  return (
    <IonRouterOutlet>
      <Route path="/adotar" element={<AdotarPage />} />
      <Route path="/adotar/:id" element={<PetAdocaoPage />} />
      <Route path="/entrar" element={<EntrarPage />} />
      <Route path="/criar-conta" element={<CriarContaPage />} />
    </IonRouterOutlet>
  );
}

function AreaLogada({ usuario }: { usuario: Usuario }): React.JSX.Element {
  useSincronizacaoDaFila();
  const fila = useFila();
  const admin = usuario.papel === 'admin';
  const { pathname } = useLocation();
  const destino = redirecionamento(pathname, admin ? 'admin' : 'cliente');
  if (destino !== null) return <Navigate to={destino} replace />;

  return (
    <>
      <AbrirPorLink />
      <IonTabs>
        <IonRouterOutlet>
          <Route path="/adotar" element={<AdotarPage />} />
          <Route path="/adotar/:id" element={<PetAdocaoPage />} />
          <Route path="/pets" element={<ListaPetsPage />} />
          <Route path="/pets/:id" element={<DetalhePetPage />} />
          <Route path="/pets/:id/editar" element={<FormPetPage />} />
          <Route path="/novo" element={<FormPetPage />} />
          <Route path="/conta" element={<ContaPage />} />
          {/* Sempre registrada: o IonRouterOutlet não aceita filho vazio ({admin && ...} = false).
              Quem não é admin nem chega aqui: redirecionamento() manda para /pets. */}
          <Route path="/contas" element={<ContasPage />} />
        </IonRouterOutlet>
        <IonTabBar slot="bottom" id="barra-abas">
          <IonTabButton tab="adotar" href="/adotar">
            <IonIcon aria-hidden="true" icon={heartOutline} />
            <IonLabel>Adotar</IonLabel>
          </IonTabButton>
          <IonTabButton tab="pets" href="/pets">
            <IonIcon aria-hidden="true" icon={paw} />
            <IonLabel>Pets</IonLabel>
            {fila.length > 0 && (
              <IonBadge color="warning" aria-label={`${fila.length} aguardando envio`}>
                {fila.length}
              </IonBadge>
            )}
          </IonTabButton>
          <IonTabButton tab="novo" href="/novo">
            <IonIcon aria-hidden="true" icon={addCircleOutline} />
            <IonLabel>Cadastrar</IonLabel>
          </IonTabButton>
          {/* Lista (vazia para cliente) em vez de false: as abas também não aceitam filho vazio. */}
          {(admin ? ['contas'] : []).map((tab) => (
            <IonTabButton key={tab} tab={tab} href="/contas">
              <IonIcon aria-hidden="true" icon={peopleOutline} />
              <IonLabel>Contas</IonLabel>
            </IonTabButton>
          ))}
          <IonTabButton tab="conta" href="/conta">
            <IonIcon aria-hidden="true" icon={personCircleOutline} />
            <IonLabel>Conta</IonLabel>
          </IonTabButton>
        </IonTabBar>
      </IonTabs>
    </>
  );
}

function Conteudo(): React.JSX.Element {
  const { carregando, usuario } = useSessao();

  if (carregando) {
    // Lendo a sessão guardada no aparelho: um instante, sem piscar a tela de login.
    return (
      <div className="abertura" aria-busy="true" aria-label="Abrindo o Adota Aí">
        <IonIcon icon={paw} aria-hidden="true" />
        <IonSpinner name="crescent" />
      </div>
    );
  }
  return usuario ? (
    <IonReactRouter key={`logado-${usuario.id}`}>
      <AreaLogada usuario={usuario} />
    </IonReactRouter>
  ) : (
    <IonReactRouter key="publico">
      <AreaPublica />
    </IonReactRouter>
  );
}

const App: React.FC = () => (
  <IonApp>
    <SessaoProvider>
      <Conteudo />
    </SessaoProvider>
  </IonApp>
);

export default App;
