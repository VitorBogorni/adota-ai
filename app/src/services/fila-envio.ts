// Guarda no aparelho os cadastros não enviados e manda com POST /pets em sincronizarFila().

import { lerJson, salvarJson } from '../adapters/armazenamento';
import type { EntradaComId, ItemFila } from '../domain/fila';
import type { Pet } from '../domain/pet';

import { ErroApi } from './http';
import { criarPet } from './pets-service';

const CHAVE = 'fila-envio';

type Ouvinte = (itens: ItemFila[]) => void;
const ouvintes = new Set<Ouvinte>();

/** Avisa a cada mudança na fila. Devolve a função que para de avisar. */
export function assinarFila(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export async function lerFila(): Promise<ItemFila[]> {
  return (await lerJson<ItemFila[]>(CHAVE)) ?? [];
}

async function gravar(itens: ItemFila[]): Promise<void> {
  await salvarJson(CHAVE, itens);
  for (const ouvinte of ouvintes) ouvinte(itens);
}

// Toda mudança é "ler, alterar, gravar", uma de cada vez: a sincronização e um cadastro
// guardado ao mesmo tempo não se atropelam. A requisição HTTP fica fora desta ordem,
// para que guardar na fila nunca espere a rede.
let ultimaMudanca: Promise<unknown> = Promise.resolve();
function alterarFila(alterar: (itens: ItemFila[]) => ItemFila[]): Promise<void> {
  const tarefa = async () => gravar(alterar(await lerFila()));
  const resultado = ultimaMudanca.then(tarefa, tarefa);
  ultimaMudanca = resultado.catch(() => undefined);
  return resultado;
}

/** Guarda o cadastro na fila. O mesmo idCliente substitui o item anterior. */
export async function enfileirar(dados: EntradaComId): Promise<ItemFila> {
  const item: ItemFila = {
    idCliente: dados.idCliente,
    dados,
    criadoEm: new Date().toISOString(),
    tentativas: 0,
    ultimaTentativaEm: null,
    ultimoErro: null,
    recusado: false,
  };
  await alterarFila((fila) => [...fila.filter((i) => i.idCliente !== dados.idCliente), item]);
  return item;
}

/** Apaga a fila inteira (ao sair da conta: os cadastros eram dela). */
export function limparFila(): Promise<void> {
  return alterarFila(() => []);
}

export function removerDaFila(idCliente: string): Promise<void> {
  return alterarFila((fila) => fila.filter((i) => i.idCliente !== idCliente));
}

export interface ResultadoSincronizacao {
  enviados: Pet[];
  recusados: ItemFila[];
  /** Falha de comunicação que interrompeu o envio (null se foi tudo). */
  erro: ErroApi | null;
}

async function enviarPendentes(): Promise<ResultadoSincronizacao> {
  const resultado: ResultadoSincronizacao = { enviados: [], recusados: [], erro: null };
  const pendentes = (await lerFila()).filter((i) => !i.recusado);

  for (const item of pendentes) {
    try {
      const pet = await criarPet(item.dados);
      resultado.enviados.push(pet);
      await removerDaFila(item.idCliente);
    } catch (e) {
      const erro = e instanceof ErroApi ? e : new ErroApi('sem-conexao', 'Falha inesperada ao enviar.');
      const recusado = erro.tipo === 'validacao';
      const atualizado: ItemFila = {
        ...item,
        tentativas: item.tentativas + 1,
        ultimaTentativaEm: new Date().toISOString(),
        ultimoErro: erro.message,
        recusado,
        errosCampos: recusado ? erro.erros : undefined,
      };
      await alterarFila((fila) => fila.map((i) => (i.idCliente === item.idCliente ? atualizado : i)));
      if (recusado) {
        resultado.recusados.push(atualizado);
        continue;
      }
      // Servidor fora do ar: não adianta tentar os próximos agora.
      resultado.erro = erro;
      break;
    }
  }
  return resultado;
}

let sincronizando: Promise<ResultadoSincronizacao> | null = null;

/** Envia o que está pendente, em ordem. Chamadas ao mesmo tempo compartilham o mesmo envio. */
export function sincronizarFila(): Promise<ResultadoSincronizacao> {
  sincronizando ??= enviarPendentes().finally(() => {
    sincronizando = null;
  });
  return sincronizando;
}
