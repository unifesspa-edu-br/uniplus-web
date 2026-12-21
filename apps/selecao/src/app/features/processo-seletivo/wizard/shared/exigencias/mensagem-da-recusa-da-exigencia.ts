import type { ProblemValidationError } from '@uniplus/shared-core/http';
import { recusaDaExigenciaDoServidor } from '../orientacao-da-recusa-do-dado';

export function mensagemDaRecusaDaExigencia(erro: ProblemValidationError): string {
  return recusaDaExigenciaDoServidor({ code: erro.code }) ?? erro.message;
}
