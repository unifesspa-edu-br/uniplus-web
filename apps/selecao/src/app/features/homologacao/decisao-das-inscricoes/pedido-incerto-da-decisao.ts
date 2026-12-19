import { computed, signal } from '@angular/core';
import type { LocalDaDecisao, PedidoDeParecer } from '@uniplus/shared-data/selecao';
import { EnvioDoComando } from '../../../envio-de-comando/envio-do-comando';
import { identificacaoDaInscricao, type InscricaoADecidir } from './inscricao-a-decidir';
import { avisoDoPedidoAnterior } from './recusas-da-decisao';

export class PedidoIncertoDaDecisao {
  readonly envio = new EnvioDoComando();
  private readonly guardado = signal<{
    pedido: PedidoDeParecer;
    inscricao: InscricaoADecidir;
    local: LocalDaDecisao;
  } | null>(null);
  readonly retido = computed(() => (this.envio.incerta() ? this.guardado() : null));
  readonly aviso = computed(() => {
    const retido = this.retido();
    return retido ? avisoDoPedidoAnterior(identificacaoDaInscricao(retido.inscricao)) : '';
  });

  guardar(pedido: PedidoDeParecer, inscricao: InscricaoADecidir, local: LocalDaDecisao): void {
    this.guardado.set({ pedido, inscricao, local });
  }

  descartar(): void {
    this.guardado.set(null);
    this.envio.recomecar();
  }
}
