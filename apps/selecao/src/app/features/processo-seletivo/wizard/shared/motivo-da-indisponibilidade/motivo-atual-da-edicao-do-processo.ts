import { InjectionToken, signal, type Signal } from '@angular/core';

/**
 * Identificador do aviso da página que explica por que a edição está parada, ou nulo
 * quando não há motivo ou fora do assistente. Usado pelos controles do cronograma
 * e dos procedimentos de recurso.
 */
export const MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO = new InjectionToken<Signal<string | null>>(
  'MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO',
  { providedIn: 'root', factory: () => signal<string | null>(null) },
);
