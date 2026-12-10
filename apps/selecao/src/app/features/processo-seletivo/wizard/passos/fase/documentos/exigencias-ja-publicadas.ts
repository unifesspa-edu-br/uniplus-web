import { InjectionToken, type Signal } from '@angular/core';

export const ExigenciasJaPublicadas = new InjectionToken<
  Signal<ReadonlyMap<string, readonly string[]>>
>('Exigências já publicadas por código de fase');
