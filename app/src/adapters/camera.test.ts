// O plugin Camera é simulado: confere o que o adaptador faz com cada resposta dele.

import { Camera } from '@capacitor/camera';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ErroPermissaoCamera, obterFoto } from './camera';

vi.mock('@capacitor/camera', () => ({
  Camera: { takePhoto: vi.fn(), chooseFromGallery: vi.fn() },
}));

afterEach(() => {
  vi.mocked(Camera.takePhoto).mockReset();
  vi.mocked(Camera.chooseFromGallery).mockReset();
});

describe('obterFoto', () => {
  it('pede a foto com qualidade 80 e tamanho limitado', async () => {
    vi.mocked(Camera.takePhoto).mockRejectedValue(new Error('User cancelled photos app'));
    await obterFoto('camera');
    expect(Camera.takePhoto).toHaveBeenCalledWith(expect.objectContaining({ quality: 80, targetWidth: 1024 }));
  });

  it('a pessoa desistiu (cancelou): volta null, sem erro', async () => {
    vi.mocked(Camera.takePhoto).mockRejectedValue(new Error('User cancelled photos app'));
    await expect(obterFoto('camera')).resolves.toBeNull();
  });

  it('permissão negada no Android: erro próprio, com o caminho para liberar', async () => {
    vi.mocked(Camera.takePhoto).mockRejectedValue(new Error('User denied access to camera'));
    const erro = await obterFoto('camera').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroPermissaoCamera);
    expect((erro as Error).message).toMatch(/permissão para usar a câmera/);
  });

  it('permissão negada no navegador (NotAllowedError) também vira ErroPermissaoCamera', async () => {
    vi.mocked(Camera.chooseFromGallery).mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
    await expect(obterFoto('galeria')).rejects.toBeInstanceOf(ErroPermissaoCamera);
  });

  it('outra falha da câmera continua sendo erro (o formulário mostra "Foto não anexada")', async () => {
    vi.mocked(Camera.takePhoto).mockRejectedValue(new Error('No camera available'));
    const erro = await obterFoto('camera').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(Error);
    expect(erro).not.toBeInstanceOf(ErroPermissaoCamera);
  });
});
