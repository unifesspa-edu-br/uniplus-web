import { Injectable } from '@angular/core';
import type { PedidoDeParecer } from '@uniplus/shared-data/selecao';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import { identificacaoDaInscricao, type InscricaoADecidir } from './inscricao-a-decidir';

export type RetidoDaDecisao = { pedido: PedidoDeParecer; inscricao: InscricaoADecidir };

function identificacaoDoRetido(retido: RetidoDaDecisao): string {
  return identificacaoDaInscricao(retido.inscricao);
}

@Injectable()
export class EnviosDaDecisao {
  readonly deferimento = new PedidoIncerto<RetidoDaDecisao>(identificacaoDoRetido);
  readonly indeferimento = new PedidoIncerto<RetidoDaDecisao>(identificacaoDoRetido);

  descartar(): void {
    this.deferimento.descartar();
    this.indeferimento.descartar();
  }
}
