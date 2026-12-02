// Adaptador da câmera (Capacitor Camera 8).
// No celular abre a câmera ou a galeria nativa; no navegador, a webcam (pwa-elements)
// ou o seletor de arquivos. Devolve a foto pronta para enviar: JPEG em data URL,
// com no máximo LADO_MAXIMO px, para o upload ser leve no 4G.

import { Camera } from '@capacitor/camera';

const LADO_MAXIMO = 1024;
const QUALIDADE = 0.8;

export type OrigemFoto = 'camera' | 'galeria';

/** A pessoa (ou o aparelho) não liberou a câmera ou as fotos para o app. */
export class ErroPermissaoCamera extends Error {
  constructor(origem: OrigemFoto) {
    super(
      origem === 'camera'
        ? 'O app não tem permissão para usar a câmera. Libere em Configurações > Apps > Adota Aí > Permissões.'
        : 'O app não tem permissão para abrir as fotos. Libere em Configurações > Apps > Adota Aí > Permissões.',
    );
    this.name = 'ErroPermissaoCamera';
  }
}

function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

function foiCancelado(erro: unknown): boolean {
  return /cancel/i.test(mensagemDe(erro));
}

/** Android: "User denied access to camera"; navegador: NotAllowedError / "Permission denied". */
function foiNegado(erro: unknown): boolean {
  return (
    (erro instanceof DOMException && erro.name === 'NotAllowedError') || /denied|permission/i.test(mensagemDe(erro))
  );
}

async function paraDataUrl(caminho: string): Promise<string> {
  const blob = await (await fetch(caminho)).blob();
  const imagem = await createImageBitmap(blob);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(imagem.width * escala);
  canvas.height = Math.round(imagem.height * escala);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a foto.');
  ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
  imagem.close();
  return canvas.toDataURL('image/jpeg', QUALIDADE);
}

/**
 * Tira ou escolhe uma foto.
 * @returns a foto em data URL, ou null se o usuário desistiu.
 * @throws ErroPermissaoCamera se a permissão foi negada; Error se a câmera falhou de outro jeito.
 */
export async function obterFoto(origem: OrigemFoto): Promise<string | null> {
  try {
    let caminho: string | undefined;
    if (origem === 'camera') {
      const foto = await Camera.takePhoto({
        quality: 80,
        targetWidth: LADO_MAXIMO,
        targetHeight: LADO_MAXIMO,
        correctOrientation: true,
      });
      caminho = foto.webPath;
    } else {
      const { results } = await Camera.chooseFromGallery({
        limit: 1,
        quality: 80,
        targetWidth: LADO_MAXIMO,
        targetHeight: LADO_MAXIMO,
        correctOrientation: true,
      });
      caminho = results[0]?.webPath;
    }
    if (!caminho) return null;
    return await paraDataUrl(caminho);
  } catch (erro) {
    if (foiNegado(erro)) throw new ErroPermissaoCamera(origem);
    if (foiCancelado(erro)) return null;
    throw erro;
  }
}
