import type { EnvioRecebido } from './textos-do-envio-do-recurso';

/**
 * O que a página do recurso entrega à do comprovante pelo `info` da navegação, que fica só em memória:
 * o `state` iria para o histórico do navegador.
 */
export interface RecursoRecebido {
  readonly recursoRecebido: EnvioRecebido;
}
