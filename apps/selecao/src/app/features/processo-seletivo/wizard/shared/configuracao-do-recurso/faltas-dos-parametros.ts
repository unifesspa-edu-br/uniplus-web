import { decimalDoCampo } from '../numero-do-campo';
import type { ParametrosDoRecurso } from './parametros-do-recurso';

/** Os parâmetros do recurso que o pedido exige preenchidos, cada um com o controle que o recebe. */
export type CampoExigidoDoRecurso = 'prazoValor' | 'prazoUnidade' | 'efeitoSuspensivo';

export interface FaltaDoRecurso {
  readonly campo: CampoExigidoDoRecurso;
  readonly mensagem: string;
}

const PRAZO_SEM_NUMERO = 'Informe o prazo do recurso, em número maior ou igual a zero.';
const SEM_UNIDADE = 'Escolha a unidade do prazo do recurso.';
const SEM_EFEITO = 'Escolha o efeito suspensivo do recurso.';

/**
 * O que falta preencher no recurso para o pedido poder seguir: o prazo, a unidade dele e o efeito
 * suspensivo. A API recusa esses três quando faltam, mas o pedido não admite nulo, então a tela os
 * confere antes e aponta o controle.
 */
export function faltasDosParametros(parametros: ParametrosDoRecurso): readonly FaltaDoRecurso[] {
  const faltas: readonly (FaltaDoRecurso & { readonly falta: boolean })[] = [
    {
      campo: 'prazoValor',
      mensagem: PRAZO_SEM_NUMERO,
      falta: decimalDoCampo(parametros.prazoValor) === null,
    },
    { campo: 'prazoUnidade', mensagem: SEM_UNIDADE, falta: parametros.prazoUnidade === '' },
    { campo: 'efeitoSuspensivo', mensagem: SEM_EFEITO, falta: parametros.efeitoSuspensivo === '' },
  ];
  return faltas.filter(({ falta }) => falta).map(({ campo, mensagem }) => ({ campo, mensagem }));
}
