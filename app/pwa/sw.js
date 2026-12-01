// Service worker da versão web. O build (vite.config.ts) preenche a versão e a lista de
// arquivos e grava em dist/sw.js. Páginas: rede primeiro; arquivos: cache primeiro.
// Respostas das APIs não passam pelo cache.

const VERSAO = '__VERSAO__';
const CACHE = `adota-ai-${VERSAO}`;
const ARQUIVOS = __ARQUIVOS__;

const endereco = (arquivo) => new URL(arquivo, self.registration.scope).href;

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ARQUIVOS.map(endereco)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('adota-ai-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  if (new URL(pedido.url).origin !== self.location.origin) return; // API e APIs públicas: só rede

  if (pedido.mode === 'navigate') {
    evento.respondWith(
      fetch(pedido)
        .then((resposta) => {
          const copia = resposta.clone();
          if (resposta.ok) caches.open(CACHE).then((cache) => cache.put(endereco('index.html'), copia));
          return resposta;
        })
        .catch(() => caches.match(endereco('index.html'), { ignoreVary: true })),
    );
    return;
  }

  // ignoreVary: o servidor responde "Vary: Origin"; a cópia guardada na instalação foi
  // pedida sem Origin e o <script type="module"> pede com Origin. O arquivo é o mesmo.
  evento.respondWith(
    caches.match(pedido, { ignoreVary: true }).then(
      (guardado) =>
        guardado ??
        fetch(pedido).then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put(pedido, copia));
          }
          return resposta;
        }),
    ),
  );
});
