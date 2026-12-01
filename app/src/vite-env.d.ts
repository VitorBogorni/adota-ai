/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Endereço da API definido no build (opcional). Ex.: VITE_API_URL=http://10.0.2.2:3333 */
  readonly VITE_API_URL?: string;
  /** De quanto em quanto tempo a fila de envio tenta de novo (padrão 10000 ms). */
  readonly VITE_INTERVALO_FILA_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
