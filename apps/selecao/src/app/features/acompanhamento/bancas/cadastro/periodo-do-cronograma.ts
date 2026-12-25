import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

/** O período do cronograma de uma análise; nulo é sem limite desse lado. */
export interface PeriodoDoCronograma {
  readonly inicio: string | null;
  readonly fim: string | null;
}

export const SEM_PERIODO: PeriodoDoCronograma = { inicio: null, fim: null };

/** Vazio quando o cronograma não limita nenhum dos lados. */
export function periodoPorExtenso({ inicio, fim }: PeriodoDoCronograma): string {
  if (inicio !== null && fim !== null) {
    return `de ${instanteLegivelComSegundos(inicio)} a ${instanteLegivelComSegundos(fim)}`;
  }
  if (inicio !== null) return `a partir de ${instanteLegivelComSegundos(inicio)}`;
  return fim === null ? '' : `até ${instanteLegivelComSegundos(fim)}`;
}

export function foraDoCronograma(
  iniciaEm: string,
  terminaEm: string,
  { inicio, fim }: PeriodoDoCronograma,
): boolean {
  const antes = inicio !== null && Date.parse(iniciaEm) < Date.parse(inicio);
  const depois = fim !== null && Date.parse(terminaEm) > Date.parse(fim);
  return antes || depois;
}
