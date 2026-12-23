import type {
  DesignacaoEmExercicioNaBancaDto,
  PedidoDeAtribuicaoDeCadastrosDto,
} from '@uniplus/shared-data/selecao';
import { FERNANDA, SEM_NOME, cadastrosDaPresidencia } from '../fixtures/atribuicao-na-banca';
import {
  ServidorDaListaDaBanca,
  problema,
  type OpcoesDaBanca,
  type PedidoRecebido,
  type Resposta,
} from './api-da-lista-da-banca';

export interface OpcoesDaAtribuicao extends OpcoesDaBanca {
  readonly pessoas?: readonly DesignacaoEmExercicioNaBancaDto[];
}

/** A API vista por quem conduz a banca: as pessoas em exercício e a atribuição. */
export class ServidorDaAtribuicao extends ServidorDaListaDaBanca {
  pessoasIndisponiveis = false;
  private readonly pessoas: readonly DesignacaoEmExercicioNaBancaDto[];

  constructor({ pessoas, ...opcoes }: OpcoesDaAtribuicao = {}) {
    super({ cadastros: cadastrosDaPresidencia(), podeConduzir: true, ...opcoes });
    this.pessoas = pessoas ?? [FERNANDA, SEM_NOME];
  }

  protected override daBanca(pedido: PedidoRecebido): Resposta {
    if (pedido.caminho.endsWith('/designacoes-em-exercicio')) return this.emExercicio();
    if (!pedido.caminho.endsWith('/atribuicoes')) return super.daBanca(pedido);
    return this.envio(() => this.atribuir(pedido.corpo as PedidoDeAtribuicaoDeCadastrosDto));
  }

  private emExercicio(): Resposta {
    if (this.pessoasIndisponiveis) {
      return problema(500, 'uniplus.teste.indisponivel', 'As pessoas não puderam ser lidas.');
    }
    return { corpo: this.pessoas };
  }

  private atribuir(pedido: PedidoDeAtribuicaoDeCadastrosDto): Resposta {
    const destino = this.pessoas.find((p) => p.designacaoId === pedido.designacaoId);
    const atribuidaA = { designacaoId: pedido.designacaoId, nome: destino?.nome ?? null };
    for (const id of pedido.avaliacaoIds) {
      this.alterar(id, { situacao: 'EM_ANALISE', atribuidaA });
    }
    const atribuicoes = pedido.avaliacaoIds.map((id) => ({ avaliacaoId: id, atribuicaoId: id }));
    return { status: 201, corpo: { atribuidaEm: '2027-01-12T15:00:00Z', atribuicoes } };
  }
}
