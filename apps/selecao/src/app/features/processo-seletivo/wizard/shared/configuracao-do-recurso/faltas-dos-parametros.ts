import { decimalDoCampo } from '../numero-do-campo';
import type { ParametrosDoRecurso } from './parametros-do-recurso';

/** Os parâmetros do recurso que o pedido exige preenchidos, cada um com o controle que o recebe. */
export type CampoExigidoDoRecurso = 'prazoValor' | 'prazoUnidade' | 'efeitoSuspensivo';

export interface FaltaDoRecurso {
  readonly campo: CampoExigidoDoRecurso;
  readonly mensagem: string;
}

interface CampoExigido {
  readonly campo: CampoExigidoDoRecurso;
  readonly mensagem: string;
  readonly falta: (parametros: ParametrosDoRecurso) => boolean;
}

const CAMPOS_EXIGIDOS: readonly CampoExigido[] = [
  {
    campo: 'prazoValor',
    mensagem: 'Informe o prazo do recurso, em número maior ou igual a zero.',
    falta: (parametros) => decimalDoCampo(parametros.prazoValor) === null,
  },
  {
    campo: 'prazoUnidade',
    mensagem: 'Escolha a unidade do prazo do recurso.',
    falta: (parametros) => parametros.prazoUnidade === '',
  },
  {
    campo: 'efeitoSuspensivo',
    mensagem: 'Escolha o efeito suspensivo do recurso.',
    falta: (parametros) => parametros.efeitoSuspensivo === '',
  },
];

/**
 * O que falta preencher no recurso para o pedido poder seguir: o prazo, a unidade dele, o efeito
 * suspensivo. A API recusa esses campos quando faltam, mas o pedido não
 * admite nulo, então a tela os confere antes e aponta o controle.
 */
export function faltasDosParametros(parametros: ParametrosDoRecurso): readonly FaltaDoRecurso[] {
  return CAMPOS_EXIGIDOS.filter(({ falta }) => falta(parametros)).map(({ campo, mensagem }) => ({
    campo,
    mensagem,
  }));
}
