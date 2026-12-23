import type {
  FormularioDaConvocacaoResumoDto,
  IdentificacaoDaConvocacao,
} from '@uniplus/shared-data/selecao';

/** O caminho até a página dos pedidos de reenvio de uma convocação. */
export interface AcessoAoReenvio {
  /** Quantos itens a pessoa ainda pode reenviar; zero quando só há pedidos atendidos ou encerrados. */
  readonly itensAReenviar: number;
  readonly acao: string;
  readonly rota: readonly string[];
}

/** Nulo quando a análise não pediu nada nesses formulários. */
export function acessoAoReenvio(
  { processoSeletivoId, convocacaoId }: IdentificacaoDaConvocacao,
  resumos: readonly FormularioDaConvocacaoResumoDto[],
): AcessoAoReenvio | null {
  const itensAReenviar = somar(resumos.map((resumo) => resumo.itensAReenviar));
  const itensPedidos = somar(resumos.map((resumo) => resumo.itensComPedidoDeReenvio));
  if (itensAReenviar === 0 && itensPedidos === 0) return null;
  return {
    itensAReenviar,
    acao: itensAReenviar > 0 ? 'Ver e reenviar os itens pedidos' : 'Ver os pedidos de reenvio',
    rota: ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId, 'pedidos-de-reenvio'],
  };
}

/** A mesma frase na tela e no leitor de tela; nula quando não falta reenviar nada. */
export function avisoDoReenvio(itensAReenviar: number): string | null {
  if (itensAReenviar === 0) return null;
  const quantidade = itensAReenviar === 1 ? '1 item' : `${itensAReenviar} itens`;
  return `A análise pediu o reenvio de ${quantidade}`;
}

function somar(quantidades: readonly (number | undefined)[]): number {
  return quantidades.reduce<number>((total, quantidade) => total + (quantidade ?? 0), 0);
}
