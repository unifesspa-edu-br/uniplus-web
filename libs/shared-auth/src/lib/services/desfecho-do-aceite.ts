import {
  deveRotacionarIdempotencyKey,
  IDEMPOTENCY_PROBLEM_CODES,
} from '@uniplus/shared-core/idempotency';
import type { ApiFailure, ApiResult } from '@uniplus/shared-core/http';

export type DesfechoDoAceite = 'aceito' | 'alterado' | 'registrado' | 'incerto' | 'recusado';

export function desfechoDoAceite(resposta: ApiResult<unknown>): DesfechoDoAceite {
  if (resposta.ok) return resposta.status === 201 ? 'aceito' : 'incerto';
  const especial = desfechoEspecifico(resposta);
  if (especial) return especial;
  return deveRotacionarIdempotencyKey(resposta.problem) ? 'recusado' : 'incerto';
}

function desfechoEspecifico(resposta: ApiFailure): DesfechoDoAceite | undefined {
  const { status, problem } = resposta;
  if (status === 404 && problem.code === 'uniplus.autorizacao.termo.versao_nao_encontrada')
    return 'alterado';
  if (status !== 409) return undefined;
  if (problem.code === 'uniplus.autorizacao.termo.vigente_alterado') return 'alterado';
  if (problem.code === 'uniplus.autorizacao.termo.sem_aceite_pendente') return 'registrado';
  if (problem.code === IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT) return 'incerto';
  return undefined;
}
