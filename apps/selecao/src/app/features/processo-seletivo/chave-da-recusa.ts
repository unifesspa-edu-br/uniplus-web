import type { ProblemDetails } from '@uniplus/shared-core/http';

export function chaveDaRecusa(problema: ProblemDetails): string {
  return JSON.stringify([
    problema.status,
    problema.code,
    problema.title,
    problema.detail ?? null,
    problema.errors ?? [],
  ]);
}
