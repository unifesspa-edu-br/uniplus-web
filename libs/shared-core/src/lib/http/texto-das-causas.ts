import type { ProblemDetails, ProblemValidationError } from './problem-details';
import { ehFalhaDoServidor } from './problem-i18n.service';

/**
 * As mensagens das causas em um só texto, na ordem recebida e sem repetir o mesmo texto;
 * `null` quando não há causa.
 */
export function textoDasCausas(
  causas: ReadonlyArray<Pick<ProblemValidationError, 'message'>> | undefined,
): string | null {
  const mensagens = [...new Set((causas ?? []).map((causa) => causa.message))];
  return mensagens.length === 0 ? null : mensagens.join(' ');
}

/** As mensagens das causas do problema, ou o título dado quando o problema não traz causas. */
export function textoDasCausasOuTitulo(
  problema: Pick<ProblemDetails, 'errors'>,
  titulo: string,
): string {
  return textoDasCausas(problema.errors) ?? titulo;
}

/**
 * Como `textoDasCausasOuTitulo`, mas a falha do servidor (status 500 ou mais) mostra só o
 * título: as causas dela não servem a quem usa a tela.
 */
export function textoDaRecusaOuTitulo(
  problema: Pick<ProblemDetails, 'status' | 'errors'>,
  titulo: string,
): string {
  return ehFalhaDoServidor(problema.status) ? titulo : textoDasCausasOuTitulo(problema, titulo);
}
