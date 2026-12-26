import { formatarDataBr } from './data-br.util';

/**
 * Início e término no fuso de Belém, como «03/02/2027, das 09:00 às 09:30»; o dia só se repete
 * quando o período passa da meia-noite.
 *
 * @param inicio instante ISO 8601 com fuso.
 * @param termino instante ISO 8601 com fuso.
 */
export function formatarPeriodoBr(inicio: string, termino: string): string {
  const dia = formatarDataBr(inicio);
  if (dia === formatarDataBr(termino)) {
    return `${dia}, das ${formatarDataBr(inicio, 'hora')} às ${formatarDataBr(termino, 'hora')}`;
  }
  return `de ${formatarDataBr(inicio, 'datetime')} até ${formatarDataBr(termino, 'datetime')}`;
}
