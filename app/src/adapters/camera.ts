// Adaptador da câmera (Capacitor Camera 8).
// No celular abre a câmera ou a galeria nativa; no navegador, a webcam (pwa-elements)
// ou o seletor de arquivos. Devolve a foto pronta para enviar: JPEG em data URL,
// com no máximo LADO_MAXIMO px, para o upload ser leve no 4G.

import { Camera } from '@capacitor/camera';

const LADO_MAXIMO = 1024;
const QUALIDADE = 0.8;

export type OrigemFoto = 'camera' | 'galeria';

function foiCancelado(erro: unknown): boolean {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  return /cancel/i.test(mensagem);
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
 * @throws Error se a câmera falhou (sem permissão, sem câmera...).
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
    if (foiCancelado(erro)) return null;
    throw erro;
  }
}
