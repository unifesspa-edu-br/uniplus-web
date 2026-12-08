import { CLIENT_PROBLEM_CODES, type ProblemDetails } from '@uniplus/shared-core/http';

export function problemaDeRespostaInesperada(title: string, status: number): ProblemDetails {
  return {
    type: 'about:blank',
    title,
    status,
    code: CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE,
    traceId: '',
  };
}
