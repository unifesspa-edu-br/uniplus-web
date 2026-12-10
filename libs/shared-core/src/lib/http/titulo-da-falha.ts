import { ehFalhaDoServidor, type ProblemI18nService } from './problem-i18n.service';
import type { ProblemDetails } from './problem-details';

/** Só o que se usa do serviço de avisos: importá-lo daqui fecharia um ciclo entre as entradas. */
export interface AvisoDeFalha {
  errorFromProblem(problema: ProblemDetails, opcoes: { title: string }): unknown;
}

export function tituloDaFalha(
  problema: ProblemDetails,
  problemas: ProblemI18nService,
  notificacoes: AvisoDeFalha,
): string {
  const titulo = problemas.resolve(problema).title;
  if (ehFalhaDoServidor(problema.status))
    notificacoes.errorFromProblem(problema, { title: titulo });
  return titulo;
}
