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

/** Telas que um link externo pode abrir. */
const ROTAS_PERMITIDAS = [/^\/pets$/, /^\/pets\/\d+$/, /^\/pets\/\d+\/editar$/, /^\/novo$/, /^\/servidor$/];

/**
 * Caminho interno de um link que abriu o app:
 *   adotaai://pets/42                → /pets/42   (link do app, ex.: notificação)
 *   https://qualquer-site/pets/42    → /pets/42   (link da versão web)
 * @returns o caminho, ou null se o link não aponta para uma tela do app.
 */
export function rotaDoLink(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  // Em "adotaai://pets/42" o navegador lê "pets" como host e "/42" como caminho.
  const caminho = (url.protocol === 'adotaai:' ? `/${url.host}${url.pathname}` : url.pathname).replace(/\/+$/, '');
  return ROTAS_PERMITIDAS.some((r) => r.test(caminho)) ? caminho : null;
}
