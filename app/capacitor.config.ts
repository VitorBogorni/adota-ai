import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.adotaai.app',
  appName: 'Adota Aí',
  webDir: 'dist',
  server: {
    // A API roda em http (computador na rede local ou emulador). Com o app em
    // https://localhost, o Android bloqueia as fotos vindas de http.
    androidScheme: 'http',
  },
};

export default config;
