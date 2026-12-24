import type { LocalDaBanca } from './composicao-das-bancas.contrato';
import type { rotasDoProcesso } from './rotas-do-processo';

/** A rota de uma banca do processo: a da etapa passa pela etapa, a da fase vai direto. */
export function rotaDaBanca(
  rotas: ReturnType<typeof rotasDoProcesso>,
  local: LocalDaBanca,
  ...final: readonly string[]
): string {
  const daEtapa = local.etapaId === null ? [] : ['etapas', local.etapaId];
  const segmentos = ['fases', local.faseId, ...daEtapa, 'bancas', local.bancaId, ...final];
  return rotas.doProcesso(local.processoId, ...segmentos);
}
