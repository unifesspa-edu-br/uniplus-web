import type { ReexameAbertoDto } from '@uniplus/shared-data/selecao';

import { titulosAguardando } from './documento-do-reexame';

export const CONCLUSAO_REGISTRADA = 'Conclusão registrada.';

/** O que dizer depois do registro, sem afirmar que o recurso foi julgado. */
export function avisoDaConclusao(reexame: ReexameAbertoDto): string {
  const aguardando = titulosAguardando(reexame);
  return aguardando.length > 0
    ? `${CONCLUSAO_REGISTRADA} Ainda falta: ${aguardando.join(', ')}.`
    : CONCLUSAO_REGISTRADA;
}
