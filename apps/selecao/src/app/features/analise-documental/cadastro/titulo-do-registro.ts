import type { EnvioComDesfecho } from '@uniplus/shared-core/http';

const SEM_CONFIRMACAO = 'Não foi possível confirmar o registro';

/** O título que afirma que nada foi gravado só vale quando nenhum envio ficou sem resposta. */
export function tituloDoRegistro<T, R>(
  envio: EnvioComDesfecho<T, R>,
  doPrimeiroEnvio: string,
): string {
  return envio.semDesfecho() ? SEM_CONFIRMACAO : doPrimeiroEnvio;
}
