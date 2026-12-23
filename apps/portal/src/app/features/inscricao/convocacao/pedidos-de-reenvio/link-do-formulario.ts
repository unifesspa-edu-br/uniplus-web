import type { IdentificacaoDaConvocacao } from '@uniplus/shared-data/selecao';

export interface LinkDoPedido {
  readonly nome: string;
  readonly rota: readonly string[];
}

/** O formulário de uma convocação, para montar os endereços que saem dele. */
export interface Destino {
  readonly convocacao: IdentificacaoDaConvocacao;
  readonly codigo: string;
}

export function linkDoFormulario({ convocacao, codigo }: Destino, titulo: string): LinkDoPedido {
  const { processoSeletivoId, convocacaoId } = convocacao;
  const rota = ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId, 'formularios'];
  return { nome: `Abrir o formulário: ${titulo}`, rota: [...rota, codigo] };
}
