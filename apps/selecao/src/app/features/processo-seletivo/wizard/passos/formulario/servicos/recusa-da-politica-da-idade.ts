import { motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';

import { resumoDaGravacaoRecusada } from '../../../shared/recusas/texto-da-recusa-no-resumo';

const LUGARES_DA_IDADE: Readonly<Record<string, string>> = {
  tipo: 'Apurar a idade em',
  data: 'Data de apuração',
  faseId: 'Fase de referência da apuração',
};

export function causasDaPoliticaDaIdade(problema: ProblemDetails): string[] {
  return resumoDaGravacaoRecusada(
    problema,
    { doCodigo: null, motivo: () => motivoDaRecusa(problema) },
    (campo) => LUGARES_DA_IDADE[campo],
    'causas recebidas',
  );
}
