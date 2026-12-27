import { Injectable } from '@angular/core';

import { PreenchimentoComMotivo } from './preenchimento-com-motivo';

export const LIMITE_DO_PARECER = 2000;

/**
 * O parecer preliminar que a pessoa está escrevendo. Fica aqui, e só na memória, para não se perder
 * sem aviso se o cadastro sair da tela.
 */
@Injectable()
export class ParecerPreliminarEmPreparo {
  readonly preenchimento = new PreenchimentoComMotivo(LIMITE_DO_PARECER);
}
