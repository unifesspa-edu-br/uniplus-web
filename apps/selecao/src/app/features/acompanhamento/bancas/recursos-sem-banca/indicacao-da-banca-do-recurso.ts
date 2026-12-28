import { Injectable, computed, inject } from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { RecursosSemBancaApi } from '@uniplus/shared-data/selecao';
import { recusaVista } from '@uniplus/shared-ui/components';

import type { RecursoAEncaminhar } from './encaminhamento-do-recurso';

export interface IndicacaoDoRecurso extends RecursoAEncaminhar {
  readonly bancaId: string;
}

@Injectable()
export class IndicacaoDaBancaDoRecurso {
  private readonly api = inject(RecursosSemBancaApi);
  readonly envio = new EnvioComDesfecho<IndicacaoDoRecurso, void>({
    chamar: ({ local, recursoId, bancaId }, contexto) =>
      this.api.indicarBanca(local.processoId, recursoId, bancaId, contexto),
    identificar: ({ descricao }) => descricao,
    conteudoDaChave: ({ local, recursoId, bancaId }) => ({ ...local, recursoId, bancaId }),
  });
  readonly recusa = computed(() =>
    recusaVista(
      this.envio.recusa(),
      {},
      {
        prefixos: ['uniplus.selecao.recurso.'],
        textos: {},
      },
    ),
  );
}
