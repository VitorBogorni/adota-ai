// Service worker da versão web. O build (vite.config.ts) preenche a versão e a lista de
// arquivos e grava em dist/sw.js. Páginas: rede primeiro; arquivos: cache primeiro.
// Respostas das APIs não passam pelo cache.
//
// Regra de atualização: o index.html e os arquivos JS/CSS que ele carrega sempre saem
// do MESMO cache (da mesma versão). Não adianta ter o HTML novo guardado se o JS novo
// que ele pede não está no cache: sem internet, a página abriria em branco.
//  - install: guarda TODOS os arquivos da versão de uma vez (se um falhar, nada vale);
//  - a versão nova espera (não usa skipWaiting sozinha): a página aberta continua com
//    a versão antiga, cujos arquivos continuam no cache;
//  - o app mostra "Nova versão disponível"; ao tocar em Atualizar, a página manda
//    'atualizar', a versão nova assume, apaga o cache antigo e a página recarrega.

const VERSAO = '__VERSAO__';
const CACHE = `adota-ai-${VERSAO}`;
const ARQUIVOS = __ARQUIVOS__;

const endereco = (arquivo) => new URL(arquivo, self.registration.scope).href;

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS.map(endereco))));
});

self.addEventListener('message', (evento) => {
  if (evento.data === 'atualizar') self.skipWaiting();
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
    // Com rede: a página mais recente (o JS dela vem da rede ou do cache da versão nova).
    // Sem rede: o index.html DESTA versão, que está no mesmo cache que o JS dela.
    // A resposta da rede não é guardada aqui de propósito: guardar o HTML novo no cache
    // da versão antiga criaria a mistura que quebra o modo offline.
    evento.respondWith(
      fetch(pedido).catch(() =>
        caches.open(CACHE).then((cache) => cache.match(endereco('index.html'), { ignoreVary: true })),
      ),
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
