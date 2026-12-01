import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.adotaai.app',
  appName: 'Adota Aí',
  webDir: 'dist',
  android: {
    // A API da apresentação roda em http (computador na rede local ou emulador),
    // e o app roda em https://localhost dentro do WebView: sem isto o Android bloqueia.
    allowMixedContent: true,
  },
};

export default config;
