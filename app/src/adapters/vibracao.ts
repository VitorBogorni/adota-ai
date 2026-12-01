// Adaptador da vibração (Capacitor Haptics): retorno tátil de sucesso ou erro.
// Se o aparelho não vibra (navegador do computador), simplesmente não faz nada.

import { Haptics, NotificationType } from '@capacitor/haptics';

export function vibrarSucesso(): void {
  Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
}

export function vibrarErro(): void {
  Haptics.notification({ type: NotificationType.Error }).catch(() => undefined);
}
