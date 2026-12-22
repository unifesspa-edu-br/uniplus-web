import type { ProblemDetails } from '@uniplus/shared-core/http';

export function causasSemRepeticaoExata(problema: ProblemDetails) {
  const vistos = new Set<string>();
  return (problema.errors ?? []).filter((causa) => {
    const identidade = JSON.stringify([
      causa.field === undefined,
      causa.field,
      causa.code,
      causa.message,
      causa.identificadores,
    ]);
    if (vistos.has(identidade)) return false;
    vistos.add(identidade);
    return true;
  });
}
