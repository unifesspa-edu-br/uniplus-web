import { PedidoIncerto } from '@uniplus/shared-core/http';
import type { PedidoDePessoaDaPortaria, PedidoDePortaria } from '@uniplus/shared-data/selecao';

/** A inclusão enviada: o nome identifica o envio sem resposta, e o CPF só vai no pedido. */
export interface RetidoDaPessoa {
  readonly pedido: PedidoDePessoaDaPortaria;
  readonly nome: string;
}

export class PedidosDasPortarias {
  readonly cadastro = new PedidoIncerto(({ numero }: PedidoDePortaria) => `portaria ${numero}`);

  descartar(): void {
    this.cadastro.descartar();
  }
}

export class PedidosDaPortaria {
  readonly inclusao = new PedidoIncerto(({ nome }: RetidoDaPessoa) => nome);

  descartar(): void {
    this.inclusao.descartar();
  }
}
