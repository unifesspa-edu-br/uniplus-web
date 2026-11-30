import { AbstractControl } from '@angular/forms';
import { ProblemDetails, distribuirCausas, textoDasCausas } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { marcarCausasNoControle, temCausasDeRecusa } from '../../shared/formulario';
import { DATA_DUPLICADA_NO_CALENDARIO_CODE } from './calendario-dias-uteis.util';

export interface FalhaDoCalendario {
  /** A data repete outra do calendário, com ou sem campo apontado. */
  readonly dataDuplicada: boolean;
  /** Falha do servidor: o único caso em que o aviso em toast acompanha o alerta. */
  readonly doServidor: boolean;
}

export function classificarFalha(problem: ProblemDetails): FalhaDoCalendario {
  return {
    dataDuplicada: problem.code === DATA_DUPLICADA_NO_CALENDARIO_CODE,
    doServidor: problem.status >= 500,
  };
}

/**
 * A parte da política que as duas escritas do calendário repetiam: avisa por toast só a falha do
 * servidor. Devolve a classificação, para quem chama decidir onde a mensagem aparece.
 */
export function aplicarPoliticaDaFalha(
  problem: ProblemDetails,
  notifications: NotificationService,
): FalhaDoCalendario {
  const falha = classificarFalha(problem);
  if (falha.doServidor) {
    notifications.errorFromProblem(problem);
  }
  return falha;
}

/**
 * Marca cada causa no controle que `destino` indica, todas as do mesmo campo, e devolve o texto
 * das demais (as sem campo e as de campo que a tela não mostra), sem repetir; `null` se não há.
 * A falha do servidor não aponta campo: as causas dela não valem.
 */
export function marcarCausasDoCalendario(
  problem: ProblemDetails,
  destino: (campo: string) => AbstractControl | null,
): string | null {
  if (!temCausasDeRecusa(problem)) return null;
  const { porCampo, gerais } = distribuirCausas(problem.errors, destino);
  porCampo.forEach((causas, controle) => marcarCausasNoControle(controle, causas, problem));
  return textoDasCausas(gerais);
}

/** O título do código só entra quando a recusa não traz causa que a tela mostre. */
export function semCausas(problem: ProblemDetails): boolean {
  return !temCausasDeRecusa(problem);
}
