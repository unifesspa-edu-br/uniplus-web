import type { ProblemI18nService } from './problem-i18n.service';
import type { UseApiResourceRef } from './use-api-resource';

/** O que dizer de uma leitura que falhou; nulo quando ela não falhou. */
export function textoDaFalhaDaLeitura(
  leitura: Pick<UseApiResourceRef<unknown>, 'problem' | 'error'>,
  problemas: ProblemI18nService,
): string | null {
  const problema = leitura.problem();
  if (problema) return problemas.resolve(problema).title;
  return leitura.error() ? problemas.semResposta().title : null;
}
