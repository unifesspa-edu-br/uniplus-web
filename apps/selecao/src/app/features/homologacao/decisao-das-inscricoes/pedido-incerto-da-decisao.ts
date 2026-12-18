import { computed, signal } from '@angular/core';
import type { PedidoDeParecer } from '@uniplus/shared-data/selecao';
import type { EnvioDoComando } from '../../../envio-de-comando/envio-do-comando';
import { identificacaoDaInscricao, type InscricaoADecidir } from './inscricao-a-decidir';
import { avisoDoPedidoAnterior } from './recusas-da-decisao';

export class PedidoIncertoDaDecisao {
  private readonly guardado = signal<{
    pedido: PedidoDeParecer;
    inscricao: InscricaoADecidir;
  } | null>(null);
  readonly retido = computed(() => (this.envio.incerta() ? this.guardado() : null));
  readonly aviso = computed(() => {
    const retido = this.retido();
    return retido ? avisoDoPedidoAnterior(identificacaoDaInscricao(retido.inscricao)) : '';
  });

  constructor(private readonly envio: EnvioDoComando) {}

  guardar(pedido: PedidoDeParecer, inscricao: InscricaoADecidir): void {
    this.guardado.set({ pedido, inscricao });
  }
}
