import type {
  ConsultaDosPareceres,
  FiltroDosPareceres,
  GrupoDeCausasDto,
  SentidoDoParecerCodigo,
} from '@uniplus/shared-data/selecao';
import type { EscopoDoParecer } from '../../parecer-da-banca/parecer-em-conjunto';
import type { CursoNaLinha, LinhaDoParecer } from './linha-do-parecer';

/** As inscrições que recebem o mesmo parecer, fixadas quando o diálogo abre. */
export interface AlvoDoParecer {
  readonly sentido: SentidoDoParecerCodigo;
  readonly causas: readonly string[];
  readonly escopo: EscopoDoParecer<ConsultaDosPareceres>;
  readonly quantidade: number;
  readonly descricao: string;
  /** Os dados de conferência, só quando o parecer é de uma pessoa. */
  readonly cursos: readonly CursoNaLinha[];
}

function escopoDas(linhas: readonly LinhaDoParecer[]) {
  return {
    escopo: {
      tipo: 'pagina' as const,
      ids: linhas.map((linha) => linha.id),
      numeroPorId: Object.fromEntries(linhas.map((linha) => [linha.id, linha.numero])),
    },
    quantidade: linhas.length,
    cursos: linhas.length === 1 ? linhas[0].cursos : [],
  };
}

export function alvoDaLinha(linha: LinhaDoParecer): AlvoDoParecer {
  return {
    sentido: linha.sentido,
    causas: linha.causas,
    ...escopoDas([linha]),
    descricao: `de número ${linha.identificacao}`,
  };
}

export function pendentesDoSentido(
  linhas: readonly LinhaDoParecer[],
  sentido: SentidoDoParecerCodigo,
): readonly LinhaDoParecer[] {
  return linhas.filter((linha) => linha.pendente && linha.sentido === sentido);
}

/** O parecer desfavorável em conjunto só vale para quem tem exatamente as mesmas causas. */
export function temAsMesmasCausas(linhas: readonly LinhaDoParecer[]): boolean {
  return new Set(linhas.map((linha) => linha.grupoDeCausas)).size <= 1;
}

export function alvoDaPagina(
  linhas: readonly LinhaDoParecer[],
  sentido: SentidoDoParecerCodigo,
): AlvoDoParecer {
  const pendentes = pendentesDoSentido(linhas, sentido);
  return {
    sentido,
    causas: pendentes[0]?.causas ?? [],
    ...escopoDas(pendentes),
    descricao: 'desta página sem parecer que valha',
  };
}

/**
 * O sentido do parecer que todas as inscrições do filtro podem receber de uma vez. Nulo quando o
 * filtro não garante que nenhuma delas tem parecer que vale, que o sentido é um só e, no
 * desfavorável, que as causas são as mesmas.
 */
export function sentidoDoFiltroInteiro(filtro: FiltroDosPareceres): SentidoDoParecerCodigo | null {
  const { sentido, situacaoDoParecer, grupoDeCausas } = filtro;
  if (situacaoDoParecer === null || situacaoDoParecer === 'VALE') return null;
  if (grupoDeCausas !== null) return sentido === 'FAVORAVEL' ? null : 'DESFAVORAVEL';
  return sentido === 'FAVORAVEL' ? sentido : null;
}

export interface FiltroEmTela {
  readonly consulta: ConsultaDosPareceres;
  readonly quantidade: number;
  readonly grupos: readonly GrupoDeCausasDto[];
}

export function alvoDoFiltro({ consulta, quantidade, grupos }: FiltroEmTela): AlvoDoParecer | null {
  const sentido = sentidoDoFiltroInteiro(consulta.filtro);
  if (!sentido) return null;
  const grupo = grupos.find((item) => item.grupo === consulta.filtro.grupoDeCausas);
  return {
    sentido,
    causas: grupo?.causas.map((causa) => causa.descricao) ?? [],
    escopo: { tipo: 'filtro', filtro: consulta, quantidade },
    quantidade,
    descricao: 'do filtro sem parecer que valha',
    cursos: [],
  };
}
