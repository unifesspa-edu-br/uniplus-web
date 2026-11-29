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

/** As causas que entram no texto: abaixo de 500, todas; na falha de servidor, só as gerais. */
function textoDasCausasDoTexto(problema: ProblemDetails): string | null {
  return falhaDeServidor(problema)
    ? textoDasCausasGeraisDoServidor(problema)
    : textoDasCausas(problema.errors);
}

/** Textos que valem só no contexto de uma operação, por código completo, antes dos gerais. */
export type MensagensDoContexto = Readonly<Record<string, { title: string; detail?: string }>>;

/**
 * O texto da recusa para a tela: as mensagens de todas as causas do problema no lugar do título do
 * código, quando há, com a orientação do código depois. A causa que aponta um campo entra também,
 * porque quem chama passa só as causas que a tela não marcou em campo (`mensagemDasDemaisCausas`);
 * na falha de servidor entram só as causas gerais.
 * A falha de servidor (5xx), que a pessoa não resolve, também vira notificação com o código de
 * rastreio; a recusa 4xx fica só no lugar onde a tela a mostra.
 */
export function mensagemDaRecusa(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  problema: ProblemDetails,
  doContexto: MensagensDoContexto = {},
): string {
  const mensagem = doContexto[problema.code] ?? problemas.resolve(problema);
  if (falhaDeServidor(problema)) {
    notificacoes.errorFromProblem(problema, { title: mensagem.title });
  }
  const geral = textoDasCausasDoTexto(problema);
  return geral === null ? textoDaRecusa(mensagem) : textoDaRecusa({ ...mensagem, title: geral });
}

/**
 * O texto da área geral depois de a tela marcar nos campos as causas que conhece: as demais causas,
 * com a orientação do código, ou `null` quando todas foram aos campos.
 */
export function mensagemDasDemaisCausas(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  problema: ProblemDetails,
  demais: readonly ProblemValidationError[],
): string | null {
  const texto = mensagemDaRecusa(problemas, notificacoes, { ...problema, errors: demais });
  const todasNosCampos = demais.length === 0 && (problema.errors?.length ?? 0) > 0;
  return todasNosCampos ? null : texto;
}

/**
 * Notifica a falha de servidor (5xx) de cada leitura assim que ela chega. Chamar em contexto de
 * injeção, no construtor do store.
 */
export function notificarFalhasDeLeitura(
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  leituras: readonly Signal<ProblemDetails | null>[],
): void {
  const notificar = (falha: ProblemDetails) =>
    notificacoes.errorFromProblem(falha, { title: problemas.resolve(falha).title });
  for (const problema of leituras) {
    effect(() => {
      const falha = problema();
      if (falha !== null && falhaDeServidor(falha)) untracked(() => notificar(falha));
    });
  }
}
