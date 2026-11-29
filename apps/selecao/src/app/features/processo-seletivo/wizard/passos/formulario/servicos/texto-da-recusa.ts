import type { ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';

export function textoDaRecusa(problem: ProblemDetails, i18n: ProblemI18nService): string {
  return i18n.resolve(problem).title;
}
