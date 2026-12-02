// Identificação de registros pela rota e links que abrem uma tela direto (deep links).
// Sem React e sem rede: só converte texto em caminho ou número.

/**
 * ID do pet que veio na URL (/pets/:id). A tela busca o pet por este número na API,
 * sem depender de um objeto guardado na memória: assim o link direto, a notificação e
 * o "recarregar página" funcionam igual a quem veio pela lista.
 * @returns o número, ou null se o texto não é um ID válido (ex.: /pets/abc).
 */
export function idDaRota(texto: string | undefined): number | null {
  if (texto === undefined || !/^\d+$/.test(texto)) return null;
  const id = Number(texto);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Telas de cada área do app (o ID do pet pode ser qualquer texto: a tela diz "não encontrado"). */
const TELAS_PUBLICAS = [/^\/adotar$/, /^\/adotar\/[^/]+$/, /^\/entrar$/, /^\/criar-conta$/];
const TELAS_LOGADAS = [
  /^\/adotar$/,
  /^\/adotar\/[^/]+$/,
  /^\/pets$/,
  /^\/pets\/[^/]+$/,
  /^\/pets\/[^/]+\/editar$/,
  /^\/novo$/,
  /^\/conta$/,
];

export type Area = 'publica' | 'cliente' | 'admin';

/**
 * Para onde mandar uma URL que não é de uma tela da área; null = a URL é de uma tela.
 *   sem login: "/" → /adotar; telas da conta (/pets, /novo…) e desconhecidas → /entrar
 *   com login: "/", desconhecidas e /contas (quem não é admin) → /pets
 * O App redireciona ANTES do IonRouterOutlet: uma rota "*" com <Navigate> lá dentro fica
 * montada (escondida) na pilha do Ionic e, como "*" casa com qualquer URL, dispara de novo
 * a cada navegação (o app voltava sozinho para o Entrar).
 */
export function redirecionamento(caminho: string, area: Area): string | null {
  const c = caminho.replace(/\/+$/, '') || '/';
  const telas = area === 'publica' ? TELAS_PUBLICAS : TELAS_LOGADAS;
  if (telas.some((r) => r.test(c)) || (area === 'admin' && c === '/contas')) return null;
  if (area === 'publica') return c === '/' ? '/adotar' : '/entrar';
  return '/pets';
}

/** Telas que um link externo pode abrir. */
const ROTAS_PERMITIDAS = [
  /^\/adotar$/,
  /^\/adotar\/\d+$/,
  /^\/pets$/,
  /^\/pets\/\d+$/,
  /^\/pets\/\d+\/editar$/,
  /^\/novo$/,
  /^\/servidor$/,
];

/**
 * Caminho interno de um link que abriu o app:
 *   adotaai://pets/42                → /pets/42   (link do app, ex.: notificação)
 *   https://qualquer-site/pets/42    → /pets/42   (link da versão web)
 * @returns o caminho, ou null se o link não aponta para uma tela do app.
 */
export function rotaDoLink(link: string): string | null {
  // O link do app é lido à mão, sem new URL(): até o Chrome 129 (WebView de muitos
  // Androids) "adotaai://pets/42" vira host "" e caminho "//pets/42"; do 130 em diante,
  // host "pets" e caminho "/42". Ler o texto funciona igual nos dois.
  const doApp = /^adotaai:\/*([^?#]*)/i.exec(link.trim());
  let caminho: string;
  if (doApp) {
    caminho = `/${doApp[1]}`;
  } else {
    try {
      caminho = new URL(link).pathname; // http(s): todos os navegadores leem igual
    } catch {
      return null;
    }
  }
  caminho = caminho.replace(/\/+$/, '');
  return ROTAS_PERMITIDAS.some((r) => r.test(caminho)) ? caminho : null;
}

/**
 * Para onde ir quando um link chega com o app aberto. null = não navegar: o link não
 * é de uma tela do app, ou o app já está nela. No Android o mesmo link chega duas
 * vezes quando ele abre o app (na partida e de novo pelo evento appUrlOpen).
 */
export function rotaParaAbrir(link: string, rotaAtual: string): string | null {
  const rota = rotaDoLink(link);
  return rota !== null && rota !== rotaAtual.replace(/\/+$/, '') ? rota : null;
}
