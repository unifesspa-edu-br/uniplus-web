const SEM_CONFIRMACAO = 'Não foi possível confirmar o registro';

/** O título que afirma que nada foi gravado só vale quando nenhum envio ficou sem resposta. */
export function tituloDoRegistro(semDesfecho: boolean, doPrimeiroEnvio: string): string {
  return semDesfecho ? SEM_CONFIRMACAO : doPrimeiroEnvio;
}
