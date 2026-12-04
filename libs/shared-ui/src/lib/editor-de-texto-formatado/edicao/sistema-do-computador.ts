import { InjectionToken } from '@angular/core';

type Navegador = Pick<Navigator, 'platform'> & { userAgentData?: { platform?: string } };

export function plataformaDoNavegador(navegador: Navegador | undefined): string {
  return navegador?.userAgentData?.platform || navegador?.platform || '';
}
export const SISTEMA_DO_COMPUTADOR = new InjectionToken<string>('Sistema do computador', {
  factory: () => plataformaDoNavegador(typeof navigator === 'undefined' ? undefined : navigator),
});
export function ehMac(sistema: string): boolean {
  return /Mac|iPhone|iPad|iPod/i.test(sistema);
}
