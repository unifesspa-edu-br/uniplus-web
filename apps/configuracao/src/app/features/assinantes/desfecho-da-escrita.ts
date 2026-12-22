import { ProblemDetails } from '@uniplus/shared-core/http';

/** Sem resposta ou com falha do servidor, a escrita pode ter sido feita. */
export function desfechoIncerto({ status }: ProblemDetails): boolean {
  return status === 0 || status >= 500;
}
