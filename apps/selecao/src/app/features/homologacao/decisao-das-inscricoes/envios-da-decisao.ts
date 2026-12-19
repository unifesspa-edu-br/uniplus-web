import { Injectable } from '@angular/core';
import { PedidoIncertoDaDecisao } from './pedido-incerto-da-decisao';

@Injectable()
export class EnviosDaDecisao {
  readonly deferimento = new PedidoIncertoDaDecisao();
  readonly indeferimento = new PedidoIncertoDaDecisao();

  descartar(): void {
    this.deferimento.descartar();
    this.indeferimento.descartar();
  }
}
