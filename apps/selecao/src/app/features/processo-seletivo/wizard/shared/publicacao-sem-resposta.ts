import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { ehGeoIndisponivel } from './geo-indisponivel';

export function publicacaoSemRespostaConclusiva(problema: ProblemDetails): boolean {
  return !ehGeoIndisponivel(problema) && !deveRotacionarIdempotencyKey(problema);
}
