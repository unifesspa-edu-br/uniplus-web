import {
  SugestaoDaHomologacaoCodigo,
  type CondicaoDto,
  type ItemDaApuracaoDto,
} from '@uniplus/shared-data/selecao';
import type { InscricaoADecidir } from './inscricao-a-decidir';

export interface LinhaDaDecisao {
  readonly referencia: string;
  readonly inscricao: InscricaoADecidir;
  readonly situacaoDaSugestao: 'deferir' | 'nao-deferir' | 'sem-sugestao';
  readonly rotuloDaSugestao: string;
  readonly podeDeferir: boolean;
  readonly explicacaoDoBloqueio: string | null;
  readonly evidencia: readonly string[];
  readonly parecerVigente: {
    readonly rotulo: string;
    readonly decididoEm: string;
  } | null;
  readonly nomeAcessivel: string;
}

function textoDaCondicao(condicao: CondicaoDto): string {
  const edicao = condicao.edicaoDoExame == null ? '' : `Edição ${condicao.edicaoDoExame}: `;
  const evidencia = condicao.evidencia;
  const partes =
    evidencia?.totalDePartes == null
      ? ''
      : ` (partes recebidas ${evidencia.partesRecebidas} de ${evidencia.totalDePartes})`;
  return `${edicao}${evidencia?.forma.rotulo ?? ''} (${condicao.situacao.rotulo})${partes}`;
}

function evidencias(item: ItemDaApuracaoDto): string[] {
  const alternativas = item.alternativas ?? [];
  return alternativas.flatMap((alternativa) =>
    alternativa.condicoes.map(
      (condicao) =>
        `${alternativas.length > 1 ? `Alternativa ${alternativa.posicao} — ` : ''}${textoDaCondicao(condicao)}`,
    ),
  );
}

function bloqueio(item: ItemDaApuracaoDto, podeDeferir: boolean): string | null {
  if (item.apuracaoRecusada)
    return `A apuração desta inscrição não pôde ser concluída: ${item.apuracaoRecusada.rotulo}. Só é possível indeferir.`;
  return podeDeferir ? null : 'A apuração não sugere deferir esta inscrição.';
}

function sugestaoDaLinha(item: ItemDaApuracaoDto) {
  const recusada = !!item.apuracaoRecusada;
  const podeDeferir = !recusada && item.sugestao?.codigo === SugestaoDaHomologacaoCodigo.DEFERIR;
  return {
    situacaoDaSugestao: (recusada
      ? 'sem-sugestao'
      : podeDeferir
        ? 'deferir'
        : 'nao-deferir') as LinhaDaDecisao['situacaoDaSugestao'],
    rotuloDaSugestao: recusada ? 'Apuração não concluída' : (item.sugestao?.rotulo ?? ''),
    podeDeferir,
    explicacaoDoBloqueio: bloqueio(item, podeDeferir),
  };
}

function parecerDaLinha(item: ItemDaApuracaoDto): LinhaDaDecisao['parecerVigente'] {
  const resultado = item.parecerVigente?.resultado;
  const decididoEm = item.parecerVigente?.decididoEm;
  return resultado && decididoEm ? { rotulo: resultado.rotulo, decididoEm } : null;
}

export function linhaDaDecisao(item: ItemDaApuracaoDto): LinhaDaDecisao {
  const numero = item.numeroInscricao ?? null;
  const referencia = item.inscricaoId.slice(-6).toUpperCase();
  return {
    referencia,
    inscricao: { id: item.inscricaoId, referencia, numero, nome: null },
    ...sugestaoDaLinha(item),
    evidencia: evidencias(item),
    parecerVigente: parecerDaLinha(item),
    nomeAcessivel: numero ? `inscrição ${numero}` : `inscrição sem número, código ${referencia}`,
  };
}
