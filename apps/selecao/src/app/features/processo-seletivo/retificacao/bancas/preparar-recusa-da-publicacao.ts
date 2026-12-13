import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusaSegura } from '../recusa-segura';

export function prepararRecusaDaPublicacao(
  recusa: RecusaDoProblema,
  titulo: string,
): RecusaOrdenada {
  return { ...recusaSegura(recusa, titulo), resposta: 0, origem: 'publicacao', aConferir: false };
}
