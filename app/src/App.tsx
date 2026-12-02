// Navegação: 3 abas (Pets, Cadastrar, Servidor) e as telas de detalhe e edição,
// que ficam na pilha da aba Pets. Cada aba guarda a própria pilha: abrir o pet 8,
// ir para Servidor e voltar para Pets mostra o pet 8 de novo.
// Aqui também ligam a sincronização da fila de envio e os links externos (deep links).

import {
  IonApp,
  IonBadge,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { addCircleOutline, paw, serverOutline } from 'ionicons/icons';
import { Navigate, Route } from 'react-router-dom';

import AbrirPorLink from './components/AbrirPorLink';
import { useFila } from './hooks/use-fila';
import { useSincronizacaoDaFila } from './hooks/use-sincronizacao';
import DetalhePetPage from './pages/DetalhePetPage';
import FormPetPage from './pages/FormPetPage';
import ListaPetsPage from './pages/ListaPetsPage';
import ServidorPage from './pages/ServidorPage';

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

const App: React.FC = () => {
  useSincronizacaoDaFila();
  const fila = useFila();

  return (
    <IonApp>
      <IonReactRouter>
        <AbrirPorLink />
        <IonTabs>
          <IonRouterOutlet>
            <Route path="/pets" element={<ListaPetsPage />} />
            <Route path="/pets/:id" element={<DetalhePetPage />} />
            <Route path="/pets/:id/editar" element={<FormPetPage />} />
            <Route path="/novo" element={<FormPetPage />} />
            <Route path="/servidor" element={<ServidorPage />} />
            <Route path="/" element={<Navigate to="/pets" replace />} />
            <Route path="*" element={<Navigate to="/pets" replace />} />
          </IonRouterOutlet>
          <IonTabBar slot="bottom" id="barra-abas">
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
            <IonTabButton tab="servidor" href="/servidor">
              <IonIcon aria-hidden="true" icon={serverOutline} />
              <IonLabel>Servidor</IonLabel>
            </IonTabButton>
          </IonTabBar>
        </IonTabs>
      </IonReactRouter>
    </IonApp>
  );
};

export default App;
