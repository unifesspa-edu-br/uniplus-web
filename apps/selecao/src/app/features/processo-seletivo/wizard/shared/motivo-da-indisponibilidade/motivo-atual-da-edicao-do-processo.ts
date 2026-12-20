import { InjectionToken, type Signal } from '@angular/core';

/**
 * Identificador do aviso da página que explica por que a edição está parada, ou nulo
 * quando não há motivo. O cronograma associa o aviso aos controles bloqueados por aria-describedby.
 */
export const MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO = new InjectionToken<Signal<string | null>>(
  'MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO',
);
