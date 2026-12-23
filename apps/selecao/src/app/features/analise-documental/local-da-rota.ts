import type { ParamMap } from '@angular/router';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

export function localDaRota(parametros: ParamMap): LocalDaBancaDeAvaliacao {
  return {
    processoId: parametros.get('id') ?? '',
    faseId: parametros.get('faseId') ?? '',
    etapaId: parametros.get('etapaId') ?? '',
    bancaId: parametros.get('bancaId') ?? '',
  };
}
