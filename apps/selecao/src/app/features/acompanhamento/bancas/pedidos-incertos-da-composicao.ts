import type {
  ContaEncontradaDto,
  DesignacaoDaComposicaoDto,
  PedidoDeConfirmacaoDaComposicao,
  PedidoDeIntegrante,
  PedidoDeSubstituicao,
} from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';
import { EnvioDoComando } from '../../../envio-de-comando/envio-do-comando';
import { PedidoIncerto } from '../../../envio-de-comando/pedido-incerto';
import type { DadosDoIntegrante, DadosDaSubstituicao } from './pedidos-da-composicao';
import { ROTULO_DA_FUNCAO } from './rotulos-da-composicao';
import { PESSOA_SEM_NOME } from './situacao-da-composicao';

export type RetidoDaConfirmacao = {
  readonly pedido: PedidoDeConfirmacaoDaComposicao;
  readonly emMontagem: number;
};
export type RetidoDaInclusao = {
  readonly pedido: PedidoDeIntegrante;
  readonly dados: DadosDoIntegrante;
  readonly conta: ContaEncontradaDto;
};
export type RetidoDaRevogacao = DesignacaoDaComposicaoDto;
export type RetidoDaSubstituicao = {
  readonly pedido: PedidoDeSubstituicao;
  readonly dados: DadosDaSubstituicao;
  readonly opcoesDeQuemSeSubstitui: readonly UiSelectOption[];
  readonly opcoesDeQuemSubstitui: readonly UiSelectOption[];
};

export function identificacaoDaConfirmacao(retido: RetidoDaConfirmacao): string {
  return `portaria ${retido.pedido.numeroDaPortaria}`;
}

export function identificacaoDaInclusao(retido: RetidoDaInclusao): string {
  const funcao = retido.dados.funcao === '' ? '' : ROTULO_DA_FUNCAO[retido.dados.funcao];
  return `${retido.conta.nomeParaExibicao}, ${funcao}`;
}

export function identificacaoDaRevogacao(retido: RetidoDaRevogacao): string {
  return retido.nome ?? PESSOA_SEM_NOME;
}

export function identificacaoDaSubstituicao(retido: RetidoDaSubstituicao): string {
  const substituida =
    retido.opcoesDeQuemSeSubstitui.find((opcao) => opcao.value === retido.dados.substituida)
      ?.label ?? PESSOA_SEM_NOME;
  const substituta =
    retido.opcoesDeQuemSubstitui.find((opcao) => opcao.value === retido.dados.substituta)?.label ??
    PESSOA_SEM_NOME;
  return `${substituida} por ${substituta}`;
}

export class PedidosDaBanca {
  readonly confirmacao = new PedidoIncerto(identificacaoDaConfirmacao);
  readonly inclusao = new PedidoIncerto(identificacaoDaInclusao);
  readonly substituicao = new PedidoIncerto(identificacaoDaSubstituicao);
  private readonly revogacoes = new Map<string, PedidoIncerto<RetidoDaRevogacao>>();
  private readonly antecipacoes = new Map<string, EnvioDoComando>();

  revogacao(designacaoId: string): PedidoIncerto<RetidoDaRevogacao> {
    const pedido = this.revogacoes.get(designacaoId) ?? new PedidoIncerto(identificacaoDaRevogacao);
    this.revogacoes.set(designacaoId, pedido);
    return pedido;
  }

  antecipacao(substituicaoId: string): EnvioDoComando {
    const envio = this.antecipacoes.get(substituicaoId) ?? new EnvioDoComando();
    this.antecipacoes.set(substituicaoId, envio);
    return envio;
  }

  descartar(): void {
    this.confirmacao.descartar();
    this.inclusao.descartar();
    this.substituicao.descartar();
    this.revogacoes.forEach((pedido) => pedido.descartar());
    this.antecipacoes.forEach((envio) => envio.recomecar());
  }
}
