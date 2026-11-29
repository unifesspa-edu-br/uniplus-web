import type { FormGroup } from '@angular/forms';
import {
  type ProblemDetails,
  type ProblemValidationError,
  distribuirCausas,
} from '@uniplus/shared-core/http';
import { marcarCausasNoControle } from '../../shared/formulario';
import { campoDaRecusa } from './fato-candidato.regras';

/** Os eixos que o tipo do fato pode não editar, com o nome que a tela dá a cada um. */
export const ROTULOS_DOS_EIXOS: Readonly<Record<string, string>> = {
  dominio: 'Tipo de dado',
  cardinalidade: 'Quantos valores',
  fonteValores: 'De onde vêm os valores',
  formato: 'Formato do texto',
  escopo: 'De quem é o dado',
};

/**
 * Põe nos controles do formulário todas as causas de cada campo que ele tem; devolve as que não
 * couberam (sem campo ou de campo que o formulário não tem).
 */
export function aplicarErrosNoFormulario(
  formulario: FormGroup,
  causas: readonly ProblemValidationError[],
  problem: ProblemDetails,
): readonly ProblemValidationError[] {
  const distribuidas = distribuirCausas(causas, (campo) => formulario.get(campoDaRecusa(campo)));
  for (const [controle, doControle] of distribuidas.porCampo) {
    marcarCausasNoControle(controle, doControle, problem);
  }
  return distribuidas.gerais;
}
