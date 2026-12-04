import { ReferenciaTipoCodigo } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import type { FaseDoCronograma } from '../../processo-seletivo.models';
import { referenciaEmFase } from '../formulario/apuracao-da-idade';

/** A data de referência que a fase declara; a fase sem ela usa a do processo. */
export type ReferenciaTemporalDaFase = NonNullable<FaseDoCronograma['referenciaTemporalDosDados']>;

/** A escolha do seletor que deixa a fase sem data própria. */
export const DATA_DO_PROCESSO = '';

/** As formas da data de referência da fase, como o seletor as nomeia. */
export const FORMAS_DA_REFERENCIA_DA_FASE = [
  { valor: DATA_DO_PROCESSO, rotulo: 'Usar a data de referência do processo' },
  { valor: ReferenciaTipoCodigo.FIM_INSCRICAO, rotulo: 'Fim das inscrições' },
  { valor: ReferenciaTipoCodigo.INICIO_FASE, rotulo: 'Início de uma fase' },
  { valor: ReferenciaTipoCodigo.FIM_FASE, rotulo: 'Fim de uma fase' },
  { valor: ReferenciaTipoCodigo.DATA_ESPECIFICA, rotulo: 'Uma data específica' },
] as const;

/** A forma pede a data: só a data específica. */
export function referenciaComData(tipo: string | null | undefined): boolean {
  return tipo === ReferenciaTipoCodigo.DATA_ESPECIFICA;
}

/** A forma pede a fase: o início ou o fim de uma fase do cronograma. */
export function referenciaComFase(tipo: string | null | undefined): boolean {
  return referenciaEmFase(tipo ?? '');
}

/**
 * A referência na forma escolhida. A data e a fase já escolhidas ficam quando a nova forma as usa,
 * para que ir de "Início de uma fase" a "Fim de uma fase" não peça a fase de novo. `null` volta a
 * usar a data do processo.
 */
export function referenciaNaForma(
  atual: ReferenciaTemporalDaFase | null | undefined,
  tipo: string,
): ReferenciaTemporalDaFase | null {
  if (tipo === DATA_DO_PROCESSO) return null;
  return {
    tipo,
    data: referenciaComData(tipo) ? (atual?.data ?? null) : null,
    tipoFaseId: referenciaComFase(tipo) ? (atual?.tipoFaseId ?? null) : null,
  };
}

/** A forma como o seletor a nomeia; o código que a tela não conhece aparece como veio. */
export function rotuloDaForma(tipo: string): string {
  return FORMAS_DA_REFERENCIA_DA_FASE.find((forma) => forma.valor === tipo)?.rotulo ?? tipo;
}

/**
 * A data de referência da fase em uma frase, para a consulta. `nomeDaFase` resolve a fase citada
 * pelo id do tipo de fase.
 */
export function leituraDaReferenciaDaFase(
  referencia: ReferenciaTemporalDaFase | null | undefined,
  nomeDaFase: (tipoFaseId: string) => string | null,
): string {
  if (referencia == null || referencia.tipo === null) return 'Usa a data de referência do processo';
  const forma = rotuloDaForma(referencia.tipo);
  if (referenciaComData(referencia.tipo)) return `${forma}: ${dataLida(referencia.data)}`;
  if (!referenciaComFase(referencia.tipo)) return forma;
  return `${forma}: ${faseLida(referencia.tipoFaseId, nomeDaFase)}`;
}

function faseLida(
  tipoFaseId: string | null,
  nomeDaFase: (tipoFaseId: string) => string | null,
): string {
  if (tipoFaseId === null) return 'fase não informada';
  return nomeDaFase(tipoFaseId) ?? 'fase que não está no cronograma';
}

function dataLida(data: string | null): string {
  return data === null || data === '' ? 'data não informada' : formatarDataBr(data);
}
