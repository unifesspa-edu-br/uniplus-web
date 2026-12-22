import { InjectionToken } from '@angular/core';

import type { ValidacaoDoPasso } from '../../processo-seletivo.models';

/**
 * Mostra, na caixa de erro do passo, a recusa de uma gravação feita por uma ação do próprio passo,
 * fora do botão de avanço. Quem provê é a página, que conduz os passos.
 */
export const MOSTRAR_RECUSA_DO_PASSO = new InjectionToken<(resultado: ValidacaoDoPasso) => void>(
  'MOSTRAR_RECUSA_DO_PASSO',
);
