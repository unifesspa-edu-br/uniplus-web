import { computed, type Signal } from '@angular/core';
import {
  ehRecusaDefinitiva,
  type ProblemDetails,
  type ProblemI18nService,
  type UseApiResourceRef,
  textoDasCausas,
} from '@uniplus/shared-core/http';
import { recusaDe, type RecusaDaLeitura } from '../../shared/recusa-da-leitura';
import { falhaDeServidor } from './falha-de-servidor';
import { FALHA_INESPERADA_DE_LEITURA, textoDaRecusa } from './mensagens-de-acesso';

type Consulta = Pick<UseApiResourceRef<unknown>, 'problem' | 'error'>;

/** O desfecho de uma ou mais consultas lidas juntas, separando o que a nova tentativa pode resolver. */
export interface DesfechoDaLeitura {
  /** A falha que uma nova tentativa pode resolver; `null` na recusa definitiva. */
  readonly falha: Signal<string | null>;
  /** A recusa definitiva (sem permissão, não encontrado), que a tela mostra sem oferecer nova tentativa. */
  readonly recusa: Signal<RecusaDaLeitura | null>;
  /** A mensagem de qualquer um dos dois desfechos; a recusa vale mais que a falha. */
  readonly mensagem: Signal<string | null>;
}

type TextoDoProblema = (problema: ProblemDetails) => string;

export function desfechoDaLeitura(
  consultas: readonly Consulta[],
  problemas: ProblemI18nService,
  textoDaFalha?: TextoDoProblema,
): DesfechoDaLeitura {
  const textoDe = textoDaConsulta(problemas, textoDaFalha);
  const problemasDas = (): ProblemDetails[] =>
    consultas.flatMap((consulta) => consulta.problem() ?? []);

  const recusa = computed(() => recusaDefinitiva(problemasDas(), textoDe));
  const falha = computed(() =>
    recusa() === null ? falhaRecuperavel(consultas, problemasDas(), textoDe) : null,
  );
  return { falha, recusa, mensagem: computed(() => recusa()?.texto ?? falha()) };
}

function recusaDefinitiva(
  problemas: readonly ProblemDetails[],
  textoDe: TextoDoProblema,
): RecusaDaLeitura | null {
  const problema = problemas.find(ehRecusaDefinitiva);
  return problema ? recusaDe(problema, textoDe(problema)) : null;
}

/**
 * O texto de cada consulta que falhou, sem repetir o mesmo texto, ou, sem problema, a falha
 * inesperada de qualquer uma.
 */
function falhaRecuperavel(
  consultas: readonly Consulta[],
  problemas: readonly ProblemDetails[],
  textoDe: TextoDoProblema,
): string | null {
  if (problemas.length > 0) return [...new Set(problemas.map(textoDe))].join(' ');
  return consultas.some((consulta) => consulta.error()) ? FALHA_INESPERADA_DE_LEITURA : null;
}

/**
 * As mensagens das causas do problema no lugar do título do código, quando há, com a orientação do
 * código depois; na falha de servidor, só o texto do código, sem as causas. Sem notificar: a falha de
 * servidor das leituras é notificada pelo store.
 */
function textoDoProblema(problemas: ProblemI18nService, problema: ProblemDetails): string {
  const mensagem = problemas.resolve(problema);
  const causas = falhaDeServidor(problema) ? null : textoDasCausas(problema.errors);
  return textoDaRecusa(causas === null ? mensagem : { ...mensagem, title: causas });
}

function textoDaConsulta(
  problemas: ProblemI18nService,
  textoDaFalha?: TextoDoProblema,
): TextoDoProblema {
  return (problema) =>
    textoDaFalha && falhaDeServidor(problema)
      ? textoDaFalha(problema)
      : textoDoProblema(problemas, problema);
}
