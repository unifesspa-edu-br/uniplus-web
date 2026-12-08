import type { RascunhoCriadoResponse } from '@uniplus/shared-data/selecao';

export interface ImportacaoConcluida {
  readonly rascunhoId: string;
  readonly diagnosticos: RascunhoCriadoResponse['diagnosticos'];
}

export function importacaoValida(valor: unknown): valor is ImportacaoConcluida {
  if (typeof valor !== 'object' || valor === null) return false;
  const importacao = valor as Record<string, unknown>;
  return typeof importacao['rascunhoId'] === 'string' && Array.isArray(importacao['diagnosticos']);
}
