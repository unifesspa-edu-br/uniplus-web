import { PedidoIncerto } from '@uniplus/shared-core/http';
import type {
  PedidoDeContato,
  PedidoDePessoaDaPortaria,
  PedidoDePortaria,
  TermoEnviadoDaPessoa,
} from '@uniplus/shared-data/selecao';

/** A inclusão enviada: o nome identifica o envio sem resposta, e o CPF só vai no pedido. */
export interface RetidoDaPessoa {
  readonly pedido: PedidoDePessoaDaPortaria;
  readonly nome: string;
}

export interface RetidoDoContato {
  readonly pedido: PedidoDeContato;
  readonly nome: string;
}

export interface RetidoDoTermo {
  readonly termo: TermoEnviadoDaPessoa;
  readonly nome: string;
}

export interface RetidoDaRetirada {
  readonly nome: string;
}

/** A correção enviada, com a revisão lida: a repetição manda as duas como foram. */
export interface RetidoDaCorrecao {
  readonly dados: PedidoDePortaria;
  readonly revisao: string;
}

export class PedidosDaPessoa {
  readonly retirada = new PedidoIncerto(({ nome }: RetidoDaRetirada) => nome);
  readonly termo = new PedidoIncerto(({ nome }: RetidoDoTermo) => nome);
  readonly contato = new PedidoIncerto(({ nome }: RetidoDoContato) => nome);

  descartar(): void {
    this.contato.descartar();
    this.termo.descartar();
    this.retirada.descartar();
  }
}

export class PedidosDasPortarias {
  readonly cadastro = new PedidoIncerto(({ numero }: PedidoDePortaria) => `portaria ${numero}`);

  descartar(): void {
    this.cadastro.descartar();
  }
}

export class PedidosDaPortaria {
  readonly inclusao = new PedidoIncerto(({ nome }: RetidoDaPessoa) => nome);
  readonly correcao = new PedidoIncerto(
    ({ dados }: RetidoDaCorrecao) => `portaria ${dados.numero}`,
  );
  private readonly pessoas = new Map<string, PedidosDaPessoa>();

  daPessoa(pessoaId: string): PedidosDaPessoa {
    const pedidos = this.pessoas.get(pessoaId) ?? new PedidosDaPessoa();
    this.pessoas.set(pessoaId, pedidos);
    return pedidos;
  }

  descartar(): void {
    this.inclusao.descartar();
    this.correcao.descartar();
    this.pessoas.forEach((pedidos) => pedidos.descartar());
  }
}
