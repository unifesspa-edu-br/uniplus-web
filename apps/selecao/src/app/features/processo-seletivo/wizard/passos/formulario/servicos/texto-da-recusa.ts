import type { ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';

export function textoDaRecusa(problem: ProblemDetails, i18n: ProblemI18nService): string {
  const mensagens = [
    ...new Set((problem.errors ?? []).map((erro) => erro.message).filter(Boolean)),
  ];
  if (mensagens.length > 0) return mensagens.join(' ');
  const { title } = i18n.resolve(problem);
  const { detail } = problem;
  return detail && detail !== title ? `${title} ${detail}` : title;
}
