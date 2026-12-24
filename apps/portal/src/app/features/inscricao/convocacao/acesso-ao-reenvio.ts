import type {
  FormularioDaConvocacaoResumoDto,
  IdentificacaoDaConvocacao,
} from '@uniplus/shared-data/selecao';

import { motivoDeNaoEnviar } from './impedimento-do-envio';
import { instantePorExtenso } from './situacao-do-envio';

/** O caminho até a página dos pedidos de reenvio de uma convocação. */
export interface AcessoAoReenvio {
  /** Quantos itens a pessoa ainda pode corrigir; zero quando só há pedidos atendidos ou encerrados. */
  readonly itensAReenviar: number;
  readonly acao: string;
  readonly rota: readonly string[];
}

export const VER_OS_PEDIDOS = 'Ver os pedidos de reenvio';

/** Nulo quando nada foi pedido de volta nesses formulários. */
export function acessoAoReenvio(
  { processoSeletivoId, convocacaoId }: IdentificacaoDaConvocacao,
  resumos: readonly FormularioDaConvocacaoResumoDto[],
): AcessoAoReenvio | null {
  const itensAReenviar = somar(resumos.map((resumo) => resumo.itensAReenviar));
  const itensPedidos = somar(resumos.map((resumo) => resumo.itensComPedidoDeReenvio));
  if (itensAReenviar === 0 && itensPedidos === 0) return null;
  return {
    itensAReenviar,
    acao: VER_OS_PEDIDOS,
    rota: rotaDosPedidos({ processoSeletivoId, convocacaoId }),
  };
}

export function rotaDosPedidos({
  processoSeletivoId,
  convocacaoId,
}: IdentificacaoDaConvocacao): readonly string[] {
  return ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId, 'pedidos-de-reenvio'];
}

/** O aviso dentro do formulário que tem item a corrigir. */
export interface AvisoNoFormulario extends AcessoAoReenvio {
  /** Até quando enviar de novo ou, com impedimento, o que impede. */
  readonly orientacao: string;
  readonly impedimento: string | null;
}

/** Nulo quando não há item a corrigir no formulário. */
export function avisoNoFormulario(
  convocacao: IdentificacaoDaConvocacao,
  resumo: FormularioDaConvocacaoResumoDto,
): AvisoNoFormulario | null {
  const acesso = acessoAoReenvio(convocacao, [resumo]);
  if (!acesso || acesso.itensAReenviar === 0) return null;
  const impedimento = motivoDeNaoEnviar(resumo);
  const orientacao = impedimento ?? orientacaoDaCorrecao(resumo.fimDoEnvio);
  return { ...acesso, orientacao, impedimento };
}

/** Na pré-análise a pessoa corrige no próprio formulário, pelo envio comum, até o fim do prazo. */
function orientacaoDaCorrecao(fimDoEnvio: string | null): string {
  const ate = fimDoEnvio === null ? 'o fim do prazo' : instantePorExtenso(fimDoEnvio);
  return `Corrija os itens pedidos neste formulário e envie de novo até ${ate}.`;
}

/** A mesma frase na tela e no leitor de tela; nula quando não falta corrigir nada. */
export function avisoDoReenvio(itensAReenviar: number): string | null {
  if (itensAReenviar === 0) return null;
  const quantidade = itensAReenviar === 1 ? '1 item' : `${itensAReenviar} itens`;
  return `Há ${quantidade} para corrigir no formulário`;
}

function somar(quantidades: readonly (number | undefined)[]): number {
  return quantidades.reduce<number>((total, quantidade) => total + (quantidade ?? 0), 0);
}
