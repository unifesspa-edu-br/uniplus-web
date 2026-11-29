import { effect, untracked, type Signal } from '@angular/core';
import {
  ProblemDetails,
  ProblemI18nService,
  separarCausas,
  textoDasCausas,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import type { NotificationService } from '@uniplus/shared-core/notifications';
import { textoDaRecusa } from './mensagens-de-acesso';

const PRIMEIRO_STATUS_DE_SERVIDOR = 500;

export function falhaDeServidor(problema: ProblemDetails): boolean {
  return problema.status >= PRIMEIRO_STATUS_DE_SERVIDOR;
}

/**
 * As causas sem campo da falha de servidor, unidas sem tirar repetição, para que o texto continue o
 * mesmo que a tela sempre mostrou nesse caso; `null` quando não há.
 */
export function textoDasCausasGeraisDoServidor(problema: ProblemDetails): string | null {
  const gerais = separarCausas(problema.errors).gerais;
  return gerais.length === 0 ? null : gerais.map((causa) => causa.message).join(' ');
}

/** Mostra as causas das recusas e o título nas falhas de servidor. */
export function mensagemDaRecusa(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  problema: ProblemDetails,
): string {
  const mensagem = problemas.resolve(problema);
  if (falhaDeServidor(problema)) {
    notificacoes.errorFromProblem(problema, { title: mensagem.title });
  }
  const geral = falhaDeServidor(problema) ? null : textoDasCausas(problema.errors);
  return geral === null ? textoDaRecusa(mensagem) : textoDaRecusa({ ...mensagem, title: geral });
}

/**
 * O texto da área geral depois de a tela marcar nos campos as causas que conhece: as demais causas,
 * ou `null` quando todas foram aos campos.
 */
export function mensagemDasDemaisCausas(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  problema: ProblemDetails,
  demais: readonly ProblemValidationError[],
): string | null {
  const texto = mensagemDaRecusa(problemas, notificacoes, { ...problema, errors: demais });
  const todasNosCampos = demais.length === 0 && (problema.errors?.length ?? 0) > 0;
  return todasNosCampos && !falhaDeServidor(problema) ? null : texto;
}

/**
 * Notifica a falha de servidor (5xx) de cada leitura assim que ela chega. Chamar em contexto de
 * injeção, no construtor do store.
 */
export function notificarFalhasDeLeitura(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  leituras: readonly Signal<ProblemDetails | null>[],
  tituloDaFalha: (falha: ProblemDetails) => string = (falha) => problemas.resolve(falha).title,
): void {
  const notificar = (falha: ProblemDetails) =>
    notificacoes.errorFromProblem(falha, { title: tituloDaFalha(falha) });
  for (const problema of leituras) {
    effect(() => {
      const falha = problema();
      if (falha !== null && falhaDeServidor(falha)) untracked(() => notificar(falha));
    });
  }
}
